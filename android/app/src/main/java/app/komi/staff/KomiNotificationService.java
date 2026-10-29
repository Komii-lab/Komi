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
    // Usamos canal v2 para garantizar que Android configure IMPORTANCE_HIGH (alerta emergente estilo WhatsApp)
    private static final String CHANNEL_ORDERS_ID = "komi_alerts_v2";
    private static final int SERVICE_NOTIFICATION_ID = 2001;

    // Conexión directa a Supabase (independiente de cookies, Vercel o localhost)
    private static final String SUPABASE_REST_URL = "https://bnwgpttpzepolncjnvaz.supabase.co/rest/v1/waiter_orders";
    private static final String SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJud2dwdHRwemVwb2xuY2pudmF6Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NTEwMzAyMSwiZXhwIjoyMTAwNjc5MDIxfQ.n4WA0RD_GJE6T9uFejS54WMVT_3PHRmvMw80qIyAW10";

    private ScheduledExecutorService executorService;
    private final Map<String, String> knownOrderStatuses = new HashMap<>();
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
                String type = intent.getStringExtra("type");
                String tableNumber = intent.getStringExtra("tableNumber");

                int notifId = (int) (System.currentTimeMillis() % 100000) + 5000;
                showOrderNotification(notifId, title != null ? title : "Aviso de Cocina", message != null ? message : "");
            } else if (ACTION_SYNC_SESSION.equals(action)) {
                // Al recibir nueva sesión, no reseteamos para no duplicar alertas
                Log.i(TAG, "Sesión de staff sincronizada en segundo plano.");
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
        // Consultar cada 3 segundos a Supabase para respuesta instantánea (< 3s)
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
            Log.d(TAG, "Error in poll loop: " + t.getMessage());
        } finally {
            if (wakeLock != null && wakeLock.isHeld()) {
                try {
                    wakeLock.release();
                } catch (Exception ignored) {}
            }
        }
    }

    private void pollSupabaseOrders() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String restaurantId = prefs.getString("restaurant_id", "");

        HttpURLConnection conn = null;
        try {
            // Consulta directa a la API REST de Supabase donde escriben tanto localhost:3000 como vercel
            StringBuilder queryUrl = new StringBuilder(SUPABASE_REST_URL);
            queryUrl.append("?select=id,status,table_number,order_type,restaurant_id,waiter_name,customer_name,items,updated_at");
            queryUrl.append("&order=updated_at.desc&limit=15");

            if (restaurantId != null && !restaurantId.trim().isEmpty()) {
                queryUrl.append("&restaurant_id=eq.").append(restaurantId.trim());
            }

            URL url = new URL(queryUrl.toString());
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(5000);
            conn.setRequestProperty("apikey", SUPABASE_KEY);
            conn.setRequestProperty("Authorization", "Bearer " + SUPABASE_KEY);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", "KomiStaffNative/1.3 (Android)");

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
        long now = System.currentTimeMillis();

        for (int i = 0; i < orders.length(); i++) {
            JSONObject o = orders.optJSONObject(i);
            if (o == null) continue;

            String orderId = o.optString("id");
            if (orderId.isEmpty()) continue;

            String status = o.optString("status");
            String prevStatus = knownOrderStatuses.get(orderId);

            // Actualizar mapa
            knownOrderStatuses.put(orderId, status);

            if (isInitialPoll) {
                continue; // En el primer arranque guardamos los estados sin generar ruido
            }

            // 1. CONDICIÓN PRINCIPAL: La orden pasó de cocina/preparación a "served" (¡Listo para servir!)
            boolean transitionedToServed = "served".equalsIgnoreCase(status) && !"served".equalsIgnoreCase(prevStatus);

            // 2. CONDICIÓN RÁPIDA: Si no la habíamos visto antes pero se marcó como "served" en los últimos 60 segundos
            boolean recentlyMarkedServed = false;
            if ("served".equalsIgnoreCase(status) && prevStatus == null) {
                long updatedTime = parseIsoDate(o.optString("updated_at"));
                if (updatedTime > 0 && (now - updatedTime) < 60000) {
                    recentlyMarkedServed = true;
                }
            }

            if (transitionedToServed || recentlyMarkedServed) {
                String orderType = o.optString("order_type", "mesa");
                String tableNumber = o.optString("table_number", "").trim();
                String waiterName = o.optString("waiter_name", "").trim();
                String customerName = o.optString("customer_name", "").trim();

                // Construir resumen de platos preparados (ej: 2x Salchibroster, 1x Broaster)
                StringBuilder dishesSummary = new StringBuilder();
                JSONArray itemsArray = o.optJSONArray("items");
                if (itemsArray != null && itemsArray.length() > 0) {
                    for (int j = 0; j < Math.min(itemsArray.length(), 3); j++) {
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
                    if (itemsArray.length() > 3) {
                        dishesSummary.append(" (+").append(itemsArray.length() - 3).append(" más)");
                    }
                }

                boolean isTakeaway = "llevar".equalsIgnoreCase(orderType) || "delivery".equalsIgnoreCase(orderType);
                String title;
                StringBuilder body = new StringBuilder();

                if (isTakeaway) {
                    // Personalización para llevar: "pedido para: [nombre]"
                    String forName = !customerName.isEmpty() ? customerName : "Cliente";
                    title = "🥡 ¡Pedido Listo! Para Llevar";
                    body.append("Pedido para: ").append(forName);
                    if (!waiterName.isEmpty()) {
                        body.append(" • Mozo: ").append(waiterName);
                    }
                    if (dishesSummary.length() > 0) {
                        body.append("\n").append(dishesSummary);
                    }
                    body.append("\n¡Listo para empaquetar y entregar!");
                } else {
                    // Personalización para mesa: "Mesa [número de mesa]"
                    String tableStr = "Mesa " + (!tableNumber.isEmpty() ? tableNumber : "1");
                    title = "🍽️ ¡Plato Listo! " + tableStr;
                    body.append(tableStr);
                    if (!customerName.isEmpty()) {
                        body.append(" (Cliente: ").append(customerName).append(")");
                    }
                    if (!waiterName.isEmpty()) {
                        body.append(" • Mozo: ").append(waiterName);
                    }
                    if (dishesSummary.length() > 0) {
                        body.append("\n").append(dishesSummary);
                    }
                    body.append("\n¡Listo para recoger y servir!");
                }

                int notifId = Math.abs(orderId.hashCode()) + 1000;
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

        // Estilo emergente (Heads-Up Banner) como WhatsApp con CATEGORY_MESSAGE y PRIORITY_MAX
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

        // Forzar vibración en el hardware físico para alertar al mozo con total certeza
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

        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            this,
            0,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_SERVICE_ID)
            .setContentTitle("Komi Staff • Activo")
            .setContentText("Monitoreando pedidos de cocina en tiempo real")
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
            serviceChannel.setDescription("Mantiene activa la conexión para recibir pedidos de cocina");
            serviceChannel.setShowBadge(false);
            serviceChannel.enableVibration(false);
            serviceChannel.setSound(null, null);
            manager.createNotificationChannel(serviceChannel);

            // Canal 2: Alertas de Cocina y Pedidos (Alta Prioridad estilo WhatsApp)
            NotificationChannel ordersChannel = new NotificationChannel(
                CHANNEL_ORDERS_ID,
                "Alertas de Cocina (Platos Listos)",
                NotificationManager.IMPORTANCE_HIGH
            );
            ordersChannel.setDescription("Alertas emergentes inmediatas cuando cocina termina un plato");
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
