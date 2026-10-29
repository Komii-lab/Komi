package app.komi.staff;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.Vibrator;
import android.os.VibrationEffect;
import android.util.Log;
import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

public class KomiNotificationService extends Service {

    public static final String TAG = "KomiNotificationServ";
    public static final String PREFS_NAME = "komi_staff_prefs";

    public static final String ACTION_SYNC_SESSION = "app.komi.staff.SYNC_SESSION";
    public static final String ACTION_SHOW_NOTIFICATION = "app.komi.staff.SHOW_NOTIFICATION";
    public static final String ACTION_STOP_SERVICE = "app.komi.staff.STOP_SERVICE";

    private static final String CHANNEL_SERVICE_ID = "komi_service_channel";
    // Canal v2 configurado con IMPORTANCE_HIGH (alerta emergente estilo WhatsApp en pantalla y bloqueo)
    private static final String CHANNEL_ORDERS_ID = "komi_alerts_v2";
    private static final int SERVICE_NOTIFICATION_ID = 2001;

    // Conexión directa a Supabase REST API (máxima velocidad, sin cookies ni intermediarios)
    private static final String SUPABASE_REST_URL = "https://bnwgpttpzepolncjnvaz.supabase.co/rest/v1/waiter_orders";
    private static final String SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJud2dwdHRwemVwb2xuY2pudmF6Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NTEwMzAyMSwiZXhwIjoyMTAwNjc5MDIxfQ.n4WA0RD_GJE6T9uFejS54WMVT_3PHRmvMw80qIyAW10";

    private ScheduledExecutorService executorService;
    private final Map<String, String> knownOrderStatuses = new HashMap<>();
    private final Map<String, String> knownPaymentStatuses = new HashMap<>();
    private boolean isInitialPoll = true;
    private PowerManager.WakeLock wakeLock;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannels();

        PowerManager powerManager = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (powerManager != null) {
            wakeLock = powerManager.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "KomiStaff::BackgroundPoll");
            wakeLock.setReferenceCounted(false);
        }

        startForegroundWithStatusNotification();
        startPollingLoop();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String action = intent.getAction();
            if (ACTION_STOP_SERVICE.equals(action)) {
                stopSelf();
                return START_NOT_STICKY;
            } else if (ACTION_SHOW_NOTIFICATION.equals(action)) {
                String title = intent.getStringExtra("title");
                String message = intent.getStringExtra("message");

                int notifId = (int) (System.currentTimeMillis() % 100000) + 5000;
                showOrderNotification(notifId, title != null ? title : "Aviso de Cocina", message != null ? message : "");
            } else if (ACTION_SYNC_SESSION.equals(action)) {
                Log.i(TAG, "Sesión de staff actualizada en segundo plano.");
            }
        }

        startForegroundWithStatusNotification();
        return START_STICKY;
    }

    private void startPollingLoop() {
        if (executorService != null && !executorService.isShutdown()) {
            return;
        }

        executorService = Executors.newSingleThreadScheduledExecutor();
        // Consultar cada 3 segundos a Supabase para respuesta en tiempo real (< 3s)
        executorService.scheduleWithFixedDelay(this::pollOrdersSafely, 1, 3, TimeUnit.SECONDS);
    }

    private void pollOrdersSafely() {
        try {
            if (wakeLock != null) {
                try {
                    wakeLock.acquire(3000);
                } catch (Exception ignored) {}
            }
            pollSupabaseOrders();
        } catch (Throwable t) {
            Log.d(TAG, "Error en bucle de polling: " + t.getMessage());
        } finally {
            if (wakeLock != null && wakeLock.isHeld()) {
                try {
                    wakeLock.release();
                } catch (Exception ignored) {}
            }
        }
    }

    private String resolveRestaurantUuid(String rawRestId) {
        if (rawRestId == null || rawRestId.trim().isEmpty()) {
            return null;
        }
        String clean = rawRestId.trim();
        // Si ya es un UUID válido (formato 8-4-4-4-12)
        if (clean.matches("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")) {
            return clean;
        }
        // Identificadores conocidos de Qué Bravazo
        if ("acc_que_bravazo".equalsIgnoreCase(clean) || "quebravazo".equalsIgnoreCase(clean) || "que-bravazo".equalsIgnoreCase(clean)) {
            return "383d5fba-ff21-49f7-9736-0c86a383bdab";
        }
        return null;
    }

    private void pollSupabaseOrders() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String restaurantId = prefs.getString("restaurant_id", "");

        HttpURLConnection conn = null;
        try {
            StringBuilder queryUrl = new StringBuilder(SUPABASE_REST_URL);
            queryUrl.append("?select=id,status,table_number,order_type,restaurant_id,waiter_name,customer_name,items,total,payment_status,payment_method,created_at,updated_at");
            queryUrl.append("&order=updated_at.desc&limit=25");

            String uuid = resolveRestaurantUuid(restaurantId);
            if (uuid != null) {
                queryUrl.append("&restaurant_id=eq.").append(uuid);
            }

            URL url = new URL(queryUrl.toString());
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(5000);
            conn.setRequestProperty("apikey", SUPABASE_KEY);
            conn.setRequestProperty("Authorization", "Bearer " + SUPABASE_KEY);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", "KomiStaffNative/1.4 (Android)");

            int code = conn.getResponseCode();
            if (code == 200) {
                BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line);
                }
                reader.close();

                JSONArray orders = new JSONArray(sb.toString());
                evaluateOrders(orders);
            } else {
                Log.d(TAG, "Supabase REST poll status: " + code);
            }
        } catch (Exception e) {
            Log.d(TAG, "Supabase REST poll failed: " + e.getMessage());
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private long parseIsoDate(String iso) {
        if (iso == null || iso.isEmpty()) return 0;
        try {
            SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
            sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
            String clean = iso.length() >= 19 ? iso.substring(0, 19) : iso;
            return sdf.parse(clean).getTime();
        } catch (Exception e) {
            return 0;
        }
    }

    private void evaluateOrders(JSONArray orders) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String role = prefs.getString("role", "").toLowerCase().trim();

        // Clasificación de rol del usuario que tiene abierta la app
        boolean isChef = role.equals("chef") || role.contains("cocin");
        boolean isCashier = role.equals("cashier") || role.contains("caj");
        boolean isOwnerOrAdmin = role.equals("owner") || role.equals("admin") || role.equals("superadmin") || role.contains("dueñ") || role.contains("duen") || role.contains("administrador");
        boolean isWaiter = role.equals("staff") || role.equals("waiter") || role.contains("meser") || role.contains("moz");
        // Si el rol aún no está definido o es genérico, alertamos tanto nuevos pedidos como platos listos
        boolean isGeneric = !isChef && !isCashier && !isOwnerOrAdmin && !isWaiter;

        long now = System.currentTimeMillis();

        for (int i = 0; i < orders.length(); i++) {
            JSONObject o = orders.optJSONObject(i);
            if (o == null) continue;

            String orderId = o.optString("id");
            if (orderId.isEmpty()) continue;

            String status = o.optString("status");
            String paymentStatus = o.optString("payment_status", "pending");
            String prevStatus = knownOrderStatuses.get(orderId);
            String prevPaymentStatus = knownPaymentStatuses.get(orderId);

            // Actualizar registros conocidos
            knownOrderStatuses.put(orderId, status);
            knownPaymentStatuses.put(orderId, paymentStatus);

            // Durante la primera consulta tras iniciar el servicio, solo registramos estados actuales
            // para evitar disparar alertas de pedidos antiguos del restaurante
            if (isInitialPoll) {
                continue;
            }

            // Datos comunes de la orden
            String orderType = o.optString("order_type", "mesa");
            String tableNumber = o.optString("table_number", "").trim();
            String waiterName = o.optString("waiter_name", "").trim();
            String customerName = o.optString("customer_name", "").trim();
            String paymentMethod = o.optString("payment_method", "").trim();
            double total = o.optDouble("total", 0.0);
            String totalStr = total > 0 ? String.format(Locale.US, "%.2f", total) : "";

            boolean isTakeaway = "llevar".equalsIgnoreCase(orderType) || "delivery".equalsIgnoreCase(orderType);
            String tableLabel = !tableNumber.isEmpty() ? ("Mesa " + tableNumber) : "Mesa 1";
            String forName = !customerName.isEmpty() ? customerName : "Cliente";

            // Resumen de platos (ej: 2x Lomo Saltado, 1x Ceviche)
            StringBuilder dishesSummary = new StringBuilder();
            JSONArray itemsArray = o.optJSONArray("items");
            if (itemsArray != null && itemsArray.length() > 0) {
                for (int j = 0; j < Math.min(itemsArray.length(), 4); j++) {
                    JSONObject item = itemsArray.optJSONObject(j);
                    if (item != null) {
                        int qty = item.optInt("quantity", item.optInt("qty", 1));
                        String name = item.optString("name", item.optString("title", "")).trim();
                        if (!name.isEmpty()) {
                            if (dishesSummary.length() > 0) dishesSummary.append(", ");
                            dishesSummary.append(qty).append("x ").append(name);
                        }
                    }
                }
                if (itemsArray.length() > 4) {
                    dishesSummary.append(" (+").append(itemsArray.length() - 4).append(" más)");
                }
            }

            long createdTime = parseIsoDate(o.optString("created_at"));
            long updatedTime = parseIsoDate(o.optString("updated_at"));

            // -------------------------------------------------------------
            // CONDICIÓN 1: NUEVO PEDIDO / COMANDA ENTRA A COCINA
            // -------------------------------------------------------------
            boolean isStatusNew = "pending".equalsIgnoreCase(status) || "confirmed".equalsIgnoreCase(status) || "preparing".equalsIgnoreCase(status);
            boolean isNewOrder = false;
            if (prevStatus == null && isStatusNew) {
                // Verificar que haya sido creado recientemente (en los últimos 5 minutos)
                if (createdTime == 0 || (now - createdTime) < 300000) {
                    isNewOrder = true;
                }
            }

            if (isNewOrder) {
                int notifId = Math.abs(orderId.hashCode()) + 1000;

                if (isChef) {
                    // Notificación para COCINERO: ¡Nueva comanda pendiente de preparar!
                    String title = isTakeaway ? "🔥 ¡Nueva Comanda! Para Llevar" : ("🔥 ¡Nueva Comanda! " + tableLabel);
                    StringBuilder body = new StringBuilder();
                    if (isTakeaway) {
                        body.append("Pedido para: ").append(forName);
                    } else {
                        body.append(tableLabel);
                        if (!customerName.isEmpty()) body.append(" (Cliente: ").append(customerName).append(")");
                    }
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                    body.append("\n¡Nueva orden pendiente en cocina!");
                    showOrderNotification(notifId, title, body.toString());

                } else if (isCashier) {
                    // Notificación para CAJERO: ¡Nuevo pedido registrado!
                    String title = isTakeaway ? "💵 ¡Nuevo Pedido! Para Llevar" : ("💵 ¡Nuevo Pedido! " + tableLabel);
                    StringBuilder body = new StringBuilder();
                    if (isTakeaway) {
                        body.append("Pedido para: ").append(forName);
                    } else {
                        body.append(tableLabel);
                    }
                    if (!totalStr.isEmpty()) body.append(" • Total: S/ ").append(totalStr);
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                    showOrderNotification(notifId, title, body.toString());

                } else if (isOwnerOrAdmin) {
                    // Notificación para DUEÑO / ADMIN: Supervisión general
                    String title = isTakeaway 
                        ? ("🔔 ¡Nuevo Pedido! Para Llevar" + (!totalStr.isEmpty() ? (" • S/ " + totalStr) : ""))
                        : ("🔔 ¡Nuevo Pedido! " + tableLabel + (!totalStr.isEmpty() ? (" • S/ " + totalStr) : ""));
                    StringBuilder body = new StringBuilder();
                    if (isTakeaway) {
                        body.append("Pedido para: ").append(forName);
                    } else {
                        body.append(tableLabel);
                        if (!customerName.isEmpty()) body.append(" (Cliente: ").append(customerName).append(")");
                    }
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                    showOrderNotification(notifId, title, body.toString());

                } else if (isGeneric) {
                    // Notificación para rol no definido: asegurar que nadie pierda una comanda
                    String title = isTakeaway ? "🔔 ¡Nuevo Pedido! Para Llevar" : ("🔔 ¡Nuevo Pedido! " + tableLabel);
                    StringBuilder body = new StringBuilder();
                    body.append(isTakeaway ? ("Pedido para: " + forName) : tableLabel);
                    if (!totalStr.isEmpty()) body.append(" • Total: S/ ").append(totalStr);
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                    showOrderNotification(notifId, title, body.toString());
                }
            }

            // -------------------------------------------------------------
            // CONDICIÓN 2: COMANDA LISTA / PLATOS TERMINADOS ("served")
            // -------------------------------------------------------------
            boolean transitionedToServed = "served".equalsIgnoreCase(status) && !"served".equalsIgnoreCase(prevStatus);
            boolean recentlyMarkedServed = false;
            if ("served".equalsIgnoreCase(status) && prevStatus == null) {
                if (updatedTime > 0 && (now - updatedTime) < 60000) {
                    recentlyMarkedServed = true;
                }
            }
            boolean isServed = transitionedToServed || recentlyMarkedServed;

            if (isServed) {
                int notifId = Math.abs(orderId.hashCode()) + 2000;

                if (isWaiter || isGeneric) {
                    // Notificación para MESERO: ¡Platos listos para recoger y servir!
                    String title;
                    StringBuilder body = new StringBuilder();

                    if (isTakeaway) {
                        title = "🥡 ¡Pedido Listo! Para Llevar";
                        body.append("Pedido para: ").append(forName);
                        if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                        if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                        body.append("\n¡Listo para empaquetar y entregar!");
                    } else {
                        title = "🍽️ ¡Plato Listo! " + tableLabel;
                        body.append(tableLabel);
                        if (!customerName.isEmpty()) body.append(" (Cliente: ").append(customerName).append(")");
                        if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                        if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                        body.append("\n¡Listo para recoger y servir!");
                    }
                    showOrderNotification(notifId, title, body.toString());

                } else if (isCashier) {
                    // Notificación para CAJERO: Comanda despachada por cocina
                    String title = isTakeaway ? "🥡 Comanda Lista: Para Llevar" : ("🍽️ Comanda Lista: " + tableLabel);
                    StringBuilder body = new StringBuilder();
                    body.append(isTakeaway ? ("Pedido para: " + forName) : tableLabel);
                    if (!totalStr.isEmpty()) body.append(" • Total: S/ ").append(totalStr);
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                    body.append("\nPlatos listos en despacho.");
                    showOrderNotification(notifId, title, body.toString());

                } else if (isOwnerOrAdmin) {
                    // Notificación para DUEÑO / ADMIN: Estado de cocina
                    String title = isTakeaway ? "🍽️ Comanda Despachada: Para Llevar" : ("🍽️ Comanda Despachada: " + tableLabel);
                    StringBuilder body = new StringBuilder();
                    body.append(isTakeaway ? ("Pedido para: " + forName) : tableLabel);
                    if (!totalStr.isEmpty()) body.append(" • S/ ").append(totalStr);
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                    showOrderNotification(notifId, title, body.toString());
                }
            }

            // -------------------------------------------------------------
            // CONDICIÓN 3: COBRO REGISTRADO ("paid")
            // -------------------------------------------------------------
            boolean transitionedToPaid = "paid".equalsIgnoreCase(paymentStatus) && !"paid".equalsIgnoreCase(prevPaymentStatus);
            if (transitionedToPaid && prevPaymentStatus != null) {
                // Alerta de pago para Cajero, Dueño/Admin y Mesero
                if (isCashier || isOwnerOrAdmin || isWaiter) {
                    int notifId = Math.abs(orderId.hashCode()) + 3000;
                    String title = isTakeaway ? "💰 ¡Cobro Registrado! Para Llevar" : ("💰 ¡Cobro Registrado! " + tableLabel);
                    StringBuilder body = new StringBuilder();
                    body.append(isTakeaway ? ("Pedido para: " + forName) : tableLabel);
                    if (!totalStr.isEmpty()) body.append(" • S/ ").append(totalStr);
                    if (!paymentMethod.isEmpty()) body.append(" (").append(paymentMethod.toUpperCase()).append(")");
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    showOrderNotification(notifId, title, body.toString());
                }
            }

            // -------------------------------------------------------------
            // CONDICIÓN 4: COMANDA ANULADA O CANCELADA
            // -------------------------------------------------------------
            boolean transitionedToCancelled = "cancelled".equalsIgnoreCase(status) && !"cancelled".equalsIgnoreCase(prevStatus) && prevStatus != null;
            if (transitionedToCancelled && isChef) {
                int notifId = Math.abs(orderId.hashCode()) + 4000;
                String title = isTakeaway ? "⚠️ Comanda Anulada: Para Llevar" : ("⚠️ Comanda Anulada: " + tableLabel);
                StringBuilder body = new StringBuilder();
                body.append(isTakeaway ? ("Pedido para: " + forName) : tableLabel);
                body.append("\nCocina: No preparar esta orden.");
                showOrderNotification(notifId, title, body.toString());
            }
        }

        if (isInitialPoll) {
            isInitialPoll = false;
        }
    }

    public void showOrderNotification(int notificationId, String title, String body) {
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;

        createNotificationChannels();

        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setAction(Intent.ACTION_MAIN);
        openAppIntent.addCategory(Intent.CATEGORY_LAUNCHER);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        PendingIntent pendingIntent = PendingIntent.getActivity(
            this,
            notificationId,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
        );

        Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);

        // Estilo emergente Heads-Up (alerta emergente superior estilo WhatsApp)
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ORDERS_ID)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setSmallIcon(R.mipmap.ic_launcher)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setSound(soundUri)
            .setVibrate(new long[]{0, 500, 200, 500, 200, 500})
            .setDefaults(NotificationCompat.DEFAULT_SOUND | NotificationCompat.DEFAULT_VIBRATE | NotificationCompat.DEFAULT_LIGHTS)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .setFullScreenIntent(pendingIntent, false);

        manager.notify(notificationId, builder.build());

        // Forzar vibración en el hardware físico para alertar al personal
        try {
            Vibrator vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator != null && vibrator.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0, 500, 200, 500, 200, 500}, -1));
                } else {
                    vibrator.vibrate(new long[]{0, 500, 200, 500, 200, 500}, -1);
                }
            }
        } catch (Exception ignored) {}
    }

    private void startForegroundWithStatusNotification() {
        createNotificationChannels();

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String role = prefs.getString("role", "").toLowerCase().trim();
        String waiterName = prefs.getString("waiter_name", "").trim();

        String roleDisplay = "Staff";
        String actionSub = "Monitoreando pedidos en tiempo real";
        if (role.equals("chef") || role.contains("cocin")) {
            roleDisplay = "Cocina";
            actionSub = "Monitoreando nuevas comandas en tiempo real";
        } else if (role.equals("cashier") || role.contains("caj")) {
            roleDisplay = "Caja";
            actionSub = "Monitoreando pedidos y cobros en tiempo real";
        } else if (role.equals("owner") || role.contains("dueñ") || role.contains("duen")) {
            roleDisplay = "Dueño";
            actionSub = "Monitoreando actividad de restaurante en tiempo real";
        } else if (role.equals("admin") || role.equals("superadmin") || role.contains("administrador")) {
            roleDisplay = "Administrador";
            actionSub = "Monitoreando actividad de restaurante en tiempo real";
        } else if (role.equals("staff") || role.equals("waiter") || role.contains("meser") || role.contains("moz")) {
            roleDisplay = "Mozo";
            actionSub = "Monitoreando platos listos de cocina en tiempo real";
        }

        String title = "Komi Staff • " + roleDisplay + (!waiterName.isEmpty() ? (" (" + waiterName + ")") : "");

        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            this,
            0,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_SERVICE_ID)
            .setContentTitle(title)
            .setContentText(actionSub)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setContentIntent(pendingIntent)
            .setPriority(NotificationCompat.PRIORITY_LOW);

        Notification notification = builder.build();

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(SERVICE_NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            } else {
                startForeground(SERVICE_NOTIFICATION_ID, notification);
            }
        } catch (Exception e) {
            Log.w(TAG, "Fallback startForeground: " + e.getMessage());
            try {
                startForeground(SERVICE_NOTIFICATION_ID, notification);
            } catch (Exception ex) {
                Log.e(TAG, "Could not start foreground: " + ex.getMessage());
            }
        }
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;

            // Canal 1: Servicio en segundo plano (silencioso)
            NotificationChannel serviceChannel = new NotificationChannel(
                CHANNEL_SERVICE_ID,
                "Servicio de Segundo Plano",
                NotificationManager.IMPORTANCE_LOW
            );
            serviceChannel.setDescription("Mantiene activa la conexión en segundo plano");
            serviceChannel.setShowBadge(false);
            serviceChannel.enableVibration(false);
            serviceChannel.setSound(null, null);
            manager.createNotificationChannel(serviceChannel);

            // Canal 2: Alertas de Cocina y Pedidos (Alta Prioridad estilo WhatsApp)
            NotificationChannel ordersChannel = new NotificationChannel(
                CHANNEL_ORDERS_ID,
                "Alertas de Pedidos y Cocina",
                NotificationManager.IMPORTANCE_HIGH
            );
            ordersChannel.setDescription("Alertas emergentes inmediatas de nuevos pedidos, platos listos y cobros");
            ordersChannel.setShowBadge(true);
            ordersChannel.enableLights(true);
            ordersChannel.enableVibration(true);
            ordersChannel.setVibrationPattern(new long[]{0, 500, 200, 500, 200, 500});
            ordersChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);

            Uri defaultSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            AudioAttributes audioAttributes = new AudioAttributes.Builder()
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_COMMUNICATION_INSTANT)
                .build();
            ordersChannel.setSound(defaultSound, audioAttributes);

            manager.createNotificationChannel(ordersChannel);
        }
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        if (executorService != null && !executorService.isShutdown()) {
            executorService.shutdownNow();
        }
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {}
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
