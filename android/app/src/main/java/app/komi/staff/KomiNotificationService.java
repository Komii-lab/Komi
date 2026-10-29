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
import android.webkit.CookieManager;
import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;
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
    private static final String CHANNEL_ORDERS_ID = "komi_orders_channel";
    private static final int SERVICE_NOTIFICATION_ID = 2001;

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
                showOrderNotification(notifId, title, message);
            } else if (ACTION_SYNC_SESSION.equals(action)) {
                // Al cambiar sesión, resetear mapa para capturar estado fresco
                isInitialPoll = true;
                knownOrderStatuses.clear();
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
        // Consultar cada 4 segundos para respuesta ultra rápida cuando cocina marca listo
        executorService.scheduleWithFixedDelay(this::pollOrdersSafely, 1, 4, TimeUnit.SECONDS);
    }

    private void pollOrdersSafely() {
        try {
            if (wakeLock != null) {
                try {
                    wakeLock.acquire(4000);
                } catch (Exception ignored) {}
            }
            pollActiveOrders();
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

    private void pollActiveOrders() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String restaurantId = prefs.getString("restaurant_id", "");
        if (restaurantId == null || restaurantId.trim().isEmpty()) {
            return;
        }

        HttpURLConnection conn = null;
        try {
            String urlStr = "https://komi-com.vercel.app/api/waiter/orders?active_only=true";
            URL url = new URL(urlStr);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(6000);
            conn.setReadTimeout(6000);
            conn.setRequestProperty("User-Agent", "KomiStaffNative/1.1 (Android)");
            conn.setRequestProperty("x-restaurant-id", restaurantId.trim());
            conn.setRequestProperty("Accept", "application/json");

            // 1. Obtener cookies de WebView (session=...)
            StringBuilder cookieHeader = new StringBuilder();
            try {
                String webCookies = CookieManager.getInstance().getCookie("https://komi-com.vercel.app");
                if (webCookies != null && !webCookies.isEmpty()) {
                    cookieHeader.append(webCookies);
                }
            } catch (Exception ignored) {}

            // 2. Cookie guardada explícitamente como respaldo
            String savedCookie = prefs.getString("session_cookie", "");
            if (savedCookie != null && !savedCookie.isEmpty()) {
                if (cookieHeader.length() > 0) cookieHeader.append("; ");
                cookieHeader.append(savedCookie);
            }

            if (cookieHeader.length() > 0) {
                conn.setRequestProperty("Cookie", cookieHeader.toString());
            }

            int code = conn.getResponseCode();
            if (code == 200) {
                BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line);
                }
                reader.close();

                JSONObject response = new JSONObject(sb.toString());
                JSONArray orders = response.optJSONArray("data");
                if (orders != null) {
                    evaluateOrders(orders);
                }
            } else {
                Log.d(TAG, "HTTP Poll status: " + code);
            }
        } catch (Exception e) {
            Log.d(TAG, "HTTP Poll failed: " + e.getMessage());
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private void evaluateOrders(JSONArray orders) {
        if (isInitialPoll) {
            // Carga inicial: almacenar estados sin disparar notificaciones de comandas pasadas
            for (int i = 0; i < orders.length(); i++) {
                JSONObject o = orders.optJSONObject(i);
                if (o != null) {
                    String id = o.optString("id");
                    String st = o.optString("status");
                    if (!id.isEmpty()) {
                        knownOrderStatuses.put(id, st);
                    }
                }
            }
            isInitialPoll = false;
            return;
        }

        for (int i = 0; i < orders.length(); i++) {
            JSONObject o = orders.optJSONObject(i);
            if (o == null) continue;

            String orderId = o.optString("id");
            if (orderId.isEmpty()) continue;

            String status = o.optString("status");
            String prevStatus = knownOrderStatuses.get(orderId);

            // Actualizar estado conocido
            knownOrderStatuses.put(orderId, status);

            // 1. EVENTO PRINCIPAL: ¡Platos listos en cocina! (status pasó a "served")
            if ("served".equals(status) && !"served".equals(prevStatus)) {
                String orderType = o.optString("order_type", "mesa");
                String tableNumber = o.optString("table_number", "");
                String waiterName = o.optString("waiter_name", "");

                String tableLabel;
                if ("delivery".equalsIgnoreCase(orderType)) {
                    tableLabel = "Delivery Web";
                } else if ("llevar".equalsIgnoreCase(orderType)) {
                    tableLabel = "Para Llevar";
                } else {
                    tableLabel = "Mesa " + (tableNumber.isEmpty() ? "?" : tableNumber);
                }

                String title = "🍽️ ¡Platos Listos! " + tableLabel;
                String body = "Cocina terminó la comanda" + (waiterName.isEmpty() ? "" : " de " + waiterName) + ". ¡Listo para recoger y servir!";

                int notifId = Math.abs(orderId.hashCode()) + 1000;
                showOrderNotification(notifId, title, body);
            }

            // 2. EVENTO SECUNDARIO: Nuevo pedido entrante
            else if (prevStatus == null && ("pending".equals(status) || "confirmed".equals(status))) {
                String orderType = o.optString("order_type", "mesa");
                String tableNumber = o.optString("table_number", "");
                String custName = o.optString("customer_name", "Cliente");

                String tableLabel = "mesa".equalsIgnoreCase(orderType)
                    ? "Mesa " + (tableNumber.isEmpty() ? "?" : tableNumber)
                    : ("delivery".equalsIgnoreCase(orderType) ? "Delivery Web" : "Para Llevar");

                String title = "🔔 ¡Nuevo Pedido! " + tableLabel;
                String body = custName + " • Comanda lista para preparación";

                int notifId = Math.abs(orderId.hashCode()) + 2000;
                showOrderNotification(notifId, title, body);
            }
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

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ORDERS_ID)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setSmallIcon(R.mipmap.ic_launcher)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setSound(soundUri)
            .setVibrate(new long[]{0, 500, 200, 500, 200, 500})
            .setAutoCancel(true)
            .setContentIntent(pendingIntent);

        manager.notify(notificationId, builder.build());

        // Forzar vibración en el hardware físico para alertar de inmediato al mozo
        try {
            Vibrator vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator != null && vibrator.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0, 450, 150, 450, 150, 450}, -1));
                } else {
                    vibrator.vibrate(new long[]{0, 450, 150, 450, 150, 450}, -1);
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
            .setContentTitle("Komi Staff • En línea")
            .setContentText("Monitoreando pedidos y avisos de cocina en tiempo real")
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

            // Canal 2: Alertas de Cocina y Pedidos (Alta Prioridad, Sonido y Vibración)
            NotificationChannel ordersChannel = new NotificationChannel(
                CHANNEL_ORDERS_ID,
                "Comandas y Cocina (Alertas)",
                NotificationManager.IMPORTANCE_HIGH
            );
            ordersChannel.setDescription("Alertas inmediatas cuando cocina termina un plato o entra una comanda");
            ordersChannel.setShowBadge(true);
            ordersChannel.enableVibration(true);
            ordersChannel.setVibrationPattern(new long[]{0, 450, 150, 450, 150, 450});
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
