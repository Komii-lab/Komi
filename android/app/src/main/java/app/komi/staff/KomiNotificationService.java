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
import java.net.URLEncoder;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

public class KomiNotificationService extends Service {

    public static final String TAG = "KomiNotificationServ";
    public static final String PREFS_NAME = "komi_staff_prefs";
    // Preferencias exclusivas del Super Admin. No se borran al cerrar sesión,
    // para no repetir la notificación diaria ni perder el punto de control de eventos.
    public static final String SAAS_PREFS_NAME = "komi_saas_prefs";

    public static final String ACTION_SYNC_SESSION = "app.komi.staff.SYNC_SESSION";
    public static final String ACTION_SHOW_NOTIFICATION = "app.komi.staff.SHOW_NOTIFICATION";
    public static final String ACTION_STOP_SERVICE = "app.komi.staff.STOP_SERVICE";

    private static final String CHANNEL_SERVICE_ID = "komi_silent_background_v3";
    // Canal v2 configurado con IMPORTANCE_HIGH (alerta emergente estilo WhatsApp en pantalla y bloqueo)
    private static final String CHANNEL_ORDERS_ID = "komi_alerts_v2";
    private static final int SERVICE_NOTIFICATION_ID = 2001;

    // API propia de Komi: el APK NO lleva ninguna clave de Supabase.
    // El servidor valida el token del dispositivo y consulta con service_role.
    private static final String API_BASE_URL = "https://komi-lab.vercel.app";
    private static final String API_SESSION_URL = API_BASE_URL + "/api/staff/live/session";
    private static final String API_ORDERS_URL = API_BASE_URL + "/api/staff/live/orders";
    private static final String API_RESTAURANTS_URL = API_BASE_URL + "/api/staff/live/restaurants";
    private static final String API_OWNERS_URL = API_BASE_URL + "/api/staff/live/owners";
    private static final String API_DAILY_SALES_URL = API_BASE_URL + "/api/staff/live/daily-sales";
    private static final String API_NEW_USERS_URL = API_BASE_URL + "/api/staff/live/new-users";
    private static final String API_WHATSAPP_URL = API_BASE_URL + "/api/staff/live/whatsapp-clicks";
    private static final String TOKEN_PREFS_KEY = "device_token";
    private static final String TOKEN_EXP_PREFS_KEY = "device_token_exp";
    private static final String LIMA_TIMEZONE = "America/Lima";

    // El Super Admin no necesita alertas por cada pedido.
    // Ventas del día: 60s (solo hasta detectar la primera venta del día).
    // Usuarios nuevos y clics de WhatsApp: 5 min, suficiente y mucho más liviano.
    private static final long SUPERADMIN_SALES_POLL_INTERVAL_MS = 60000L;
    private static final long SUPERADMIN_EVENT_POLL_INTERVAL_MS = 300000L;

    private ScheduledExecutorService executorService;
    private final Map<String, String> knownOrderStatuses = new HashMap<>();
    private final Map<String, String> knownPaymentStatuses = new HashMap<>();
    private final Map<String, String> slugToUuidCache = new HashMap<>();

    private boolean isInitialPoll = true;
    private String lastPolledRestaurantUuid = "";
    private String lastPolledRole = "";
    private long lastSuperAdminSalesPollAt = 0L;
    private long lastSuperAdminUsersPollAt = 0L;
    private long lastSuperAdminWhatsAppPollAt = 0L;
    private PowerManager.WakeLock wakeLock;

    private static class RestaurantInfo {
        String name = "";
        String phone = "";
    }

    private int consecutiveNoChanges = 0;
    private long currentPollIntervalMs = 4000L;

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
                return START_STICKY;
            } else if (ACTION_SYNC_SESSION.equals(action)) {
                Log.i(TAG, "Sesión de staff actualizada en segundo plano.");
                consecutiveNoChanges = 0;
                currentPollIntervalMs = 3500L;
                startForegroundWithStatusNotification();
                return START_STICKY;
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
        scheduleNextPoll(1000L);
    }

    private void scheduleNextPoll(long delayMs) {
        if (executorService == null || executorService.isShutdown()) return;
        executorService.schedule(this::pollOrdersSafely, delayMs, TimeUnit.MILLISECONDS);
    }

    private void pollOrdersSafely() {
        boolean hadChanges = false;
        try {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            boolean isLoggedIn = prefs.getBoolean("is_logged_in", false);
            String role = prefs.getString("role", "").trim();

            // Si el usuario no ha iniciado sesión, no consumir batería ni red
            if (!isLoggedIn || role.isEmpty()) {
                scheduleNextPoll(20000L);
                return;
            }

            // OPTIMIZACIÓN DE BATERÍA:
            // Solo adquirir WakeLock brevemente si la pantalla está apagada
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            boolean isScreenOn = (pm != null && pm.isInteractive());
            if (!isScreenOn && wakeLock != null) {
                try {
                    wakeLock.acquire(2000L);
                } catch (Exception ignored) {}
            }

            hadChanges = pollSupabaseOrders();
        } catch (Throwable t) {
            Log.d(TAG, "Error en bucle de polling: " + t.getMessage());
        } finally {
            if (wakeLock != null && wakeLock.isHeld()) {
                try {
                    wakeLock.release();
                } catch (Exception ignored) {}
            }

            // AJUSTE ADAPTATIVO:
            // Alta frecuencia (3.5s) si hay cambios recientes; baja frecuencia (12s–25s) en inactividad
            if (hadChanges) {
                consecutiveNoChanges = 0;
                currentPollIntervalMs = 3500L;
            } else {
                consecutiveNoChanges++;
                if (consecutiveNoChanges > 25) {
                    currentPollIntervalMs = 25000L; // 25s en reposo prolongado
                } else if (consecutiveNoChanges > 8) {
                    currentPollIntervalMs = 12000L; // 12s sin actividad reciente
                } else {
                    currentPollIntervalMs = 4500L;
                }
            }
            scheduleNextPoll(currentPollIntervalMs);
        }
    }

    private String getOrResolveRestaurantUuid(String rawRestId, String rawSlug) {
        // 1. Si rawRestId ya es un UUID válido (formato 8-4-4-4-12)
        if (rawRestId != null && rawRestId.trim().matches("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")) {
            return rawRestId.trim();
        }

        // 2. Si rawSlug ya es un UUID válido
        if (rawSlug != null && rawSlug.trim().matches("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")) {
            return rawSlug.trim();
        }

        // 3. Revisar en caché de slugs resueltos
        String targetSlug = (rawSlug != null && !rawSlug.trim().isEmpty()) ? rawSlug.trim() : (rawRestId != null ? rawRestId.trim() : "");
        if (targetSlug.isEmpty()) return null;
        targetSlug = targetSlug.toLowerCase();

        if (slugToUuidCache.containsKey(targetSlug)) {
            return slugToUuidCache.get(targetSlug);
        }

        // 4. Mapeo conocido para Qué Bravazo
        if ("acc_que_bravazo".equals(targetSlug) || "quebravazo".equals(targetSlug) || "que-bravazo".equals(targetSlug)) {
            slugToUuidCache.put(targetSlug, "383d5fba-ff21-49f7-9736-0c86a383bdab");
            return "383d5fba-ff21-49f7-9736-0c86a383bdab";
        }

        // 5. Resolución dinámica: el servidor de Komi traduce el slug a UUID
        //    al registrar el dispositivo (ver registerDevice).
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String resolved = prefs.getString("resolved_restaurant_id", "");
        if (resolved != null && resolved.matches("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")) {
            slugToUuidCache.put(targetSlug, resolved);
            return resolved;
        }

        return null;
    }

    private boolean pollSupabaseOrders() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        boolean isLoggedIn = prefs.getBoolean("is_logged_in", false);
        String role = prefs.getString("role", "").toLowerCase().trim();
        String rawRestId = prefs.getString("restaurant_id", "");
        String rawSlug = prefs.getString("restaurant_slug", "");

        // AISLAMIENTO MULTI-TENANT OBLIGATORIO:
        // Si no está logueado o no hay rol, NO consultar ninguna orden.
        if (!isLoggedIn || role.isEmpty()) {
            return false;
        }

        // El Super Admin monitorea TODA la plataforma, sin filtrar por restaurante.
        if (isSuperAdminRole(role)) {
            if (!role.equals(lastPolledRole)) {
                lastPolledRole = role;
                startForegroundWithStatusNotification();
            }
            pollSuperAdminActivity();
            return false;
        }

        // Registra/renueva el token del dispositivo contra la API de Komi.
        // Sin token no se consulta nada (el APK no guarda claves de Supabase).
        if (!ensureDeviceToken(prefs)) {
            Log.d(TAG, "Sin token de dispositivo; se reintentará en el próximo ciclo.");
            return false;
        }

        String restaurantUuid = getOrResolveRestaurantUuid(rawRestId, rawSlug);
        // Si no se puede validar el UUID del restaurante, NO consultar para jamás mezclar órdenes de otros locales
        if (restaurantUuid == null || restaurantUuid.isEmpty()) {
            Log.d(TAG, "No se pudo identificar el UUID del restaurante (" + rawRestId + " / " + rawSlug + "). Omitiendo consulta.");
            return false;
        }

        // Si cambió el restaurante logueado, resetear mapa para no heredar órdenes del local anterior
        if (!restaurantUuid.equals(lastPolledRestaurantUuid)) {
            Log.i(TAG, "Cambio de restaurante: de " + lastPolledRestaurantUuid + " a " + restaurantUuid + ". Reseteando historial.");
            lastPolledRestaurantUuid = restaurantUuid;
            knownOrderStatuses.clear();
            knownPaymentStatuses.clear();
            isInitialPoll = true;
        }

        // Si cambió el rol, actualizar el título del drawer
        if (!role.equals(lastPolledRole)) {
            lastPolledRole = role;
            startForegroundWithStatusNotification();
        }

        // Consulta filtrada por el restaurante del token (el servidor valida el aislamiento).
        JSONArray orders = fetchJsonArray(
                API_ORDERS_URL + "?restaurantId=" + restaurantUuid + "&limit=25"
        );
        if (orders != null && orders.length() > 0) {
            return evaluateOrders(orders, role);
        }
        return false;
    }

    // =========================================================================
    // TOKEN DE DISPOSITIVO (sin claves en el APK)
    // =========================================================================

    private boolean ensureDeviceToken(SharedPreferences prefs) {
        String token = prefs.getString(TOKEN_PREFS_KEY, "");
        long expiresAt = prefs.getLong(TOKEN_EXP_PREFS_KEY, 0L);
        // Renovar 1 día antes de que expire para no quedarnos sin token a mitad de turno.
        if (token != null && !token.isEmpty() && expiresAt > System.currentTimeMillis() + 86400000L) {
            return true;
        }
        return registerDevice(prefs);
    }

    private boolean registerDevice(SharedPreferences prefs) {
        String uid = prefs.getString("waiter_id", "");
        String email = prefs.getString("waiter_email", "");
        String restaurantId = prefs.getString("restaurant_id", "");
        String slug = prefs.getString("restaurant_slug", "");
        String role = prefs.getString("role", "staff");
        String name = prefs.getString("waiter_name", "");
        String rawAuthToken = prefs.getString("auth_token", "");
        String authToken = rawAuthToken != null ? rawAuthToken.trim() : "";

        HttpURLConnection conn = null;
        try {
            JSONObject payload = new JSONObject();
            payload.put("uid", uid);
            payload.put("email", email);
            payload.put("restaurantId", restaurantId);
            payload.put("slug", slug);
            payload.put("role", role);
            payload.put("name", name);

            URL url = new URL(API_SESSION_URL);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(8000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", "KomiStaffNative/1.6 (Android)");
            if (!authToken.isEmpty()) {
                conn.setRequestProperty("Authorization", "Bearer " + authToken);
            }
            conn.getOutputStream().write(payload.toString().getBytes("UTF-8"));

            int code = conn.getResponseCode();
            if (code != 200 && code != 201) {
                Log.d(TAG, "Registro de dispositivo rechazado: HTTP " + code);
                return false;
            }

            BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) sb.append(line);
            reader.close();

            JSONObject json = new JSONObject(sb.toString());
            String token = json.optString("token", "");
            if (token.isEmpty()) return false;

            String resolvedRestaurantId = json.optString("restaurantId", "");
            String serverRole = json.optString("role", "");

            SharedPreferences.Editor editor = prefs.edit();
            editor.putString(TOKEN_PREFS_KEY, token);
            editor.putLong(TOKEN_EXP_PREFS_KEY, json.optLong("expiresAt", 0L));
            if (!resolvedRestaurantId.isEmpty()) {
                editor.putString("resolved_restaurant_id", resolvedRestaurantId);
            }
            if (!serverRole.isEmpty()) {
                editor.putString("server_role", serverRole);
            }
            editor.apply();

            Log.i(TAG, "Dispositivo registrado. Rol autoritativo: " + serverRole);
            return true;
        } catch (Exception e) {
            Log.d(TAG, "No se pudo registrar el dispositivo: " + e.getMessage());
            return false;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    // =========================================================================
    // NOTIFICACIONES GLOBALES PARA EL SUPER ADMIN
    // =========================================================================

    private boolean isSuperAdminRole(String role) {
        if (role == null) return false;
        String clean = role.toLowerCase().trim();
        return clean.equals("superadmin") || clean.equals("super_admin") ||
                clean.equals("super-admin") || clean.contains("super admin") ||
                clean.contains("superadmin");
    }

    private void pollSuperAdminActivity() {
        long now = System.currentTimeMillis();
        SharedPreferences saasPrefs = getSharedPreferences(SAAS_PREFS_NAME, Context.MODE_PRIVATE);

        if (now - lastSuperAdminSalesPollAt >= SUPERADMIN_SALES_POLL_INTERVAL_MS) {
            lastSuperAdminSalesPollAt = now;
            try {
                pollDailySalesActivity(saasPrefs);
            } catch (Throwable t) {
                Log.d(TAG, "Error consultando actividad diaria: " + t.getMessage());
            }
        }

        if (now - lastSuperAdminUsersPollAt >= SUPERADMIN_EVENT_POLL_INTERVAL_MS) {
            lastSuperAdminUsersPollAt = now;
            try {
                pollNewRegisteredUsers(saasPrefs);
            } catch (Throwable t) {
                Log.d(TAG, "Error consultando usuarios nuevos: " + t.getMessage());
            }
        }

        if (now - lastSuperAdminWhatsAppPollAt >= SUPERADMIN_EVENT_POLL_INTERVAL_MS) {
            lastSuperAdminWhatsAppPollAt = now;
            try {
                pollWhatsAppClicks(saasPrefs);
            } catch (Throwable t) {
                Log.d(TAG, "Error consultando clics de WhatsApp: " + t.getMessage());
            }
        }
    }

    /**
     * GET a la API de Komi con el token del dispositivo.
     * La respuesta tiene la forma { ok: true, data: [...] }.
     * Si el token expiró (401/403) se re-registra el dispositivo y se reintenta una vez.
     */
    private JSONArray fetchJsonArray(String urlString) {
        JSONArray first = execJsonGet(urlString);
        if (first != null) return first;

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        if (registerDevice(prefs)) {
            return execJsonGet(urlString);
        }
        return null;
    }

    private JSONArray execJsonGet(String urlString) {
        HttpURLConnection conn = null;
        try {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String token = prefs.getString(TOKEN_PREFS_KEY, "");

            URL url = new URL(urlString);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(5000);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", "KomiStaffNative/1.6 (Android)");
            if (token != null && !token.isEmpty()) {
                conn.setRequestProperty("x-komi-token", token);
            }

            int code = conn.getResponseCode();
            if (code != 200) {
                Log.d(TAG, "API Komi status " + code + " en " + urlString);
                return null;
            }

            BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line);
            }
            reader.close();

            JSONObject json = new JSONObject(sb.toString());
            JSONArray data = json.optJSONArray("data");
            return data != null ? data : new JSONArray();
        } catch (Throwable t) {
            Log.d(TAG, "API Komi GET falló: " + t.getMessage());
            return null;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private String getLimaDateKey() {
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        sdf.setTimeZone(TimeZone.getTimeZone(LIMA_TIMEZONE));
        return sdf.format(new Date());
    }

    private String getLimaStartOfDayIso() {
        Calendar cal = Calendar.getInstance(TimeZone.getTimeZone(LIMA_TIMEZONE), Locale.US);
        cal.set(Calendar.HOUR_OF_DAY, 0);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);

        SimpleDateFormat utc = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        utc.setTimeZone(TimeZone.getTimeZone("UTC"));
        return utc.format(new Date(cal.getTimeInMillis()));
    }

    private String trimTo(String value, int maxLength) {
        if (value == null) return "";
        String clean = value.trim();
        return clean.length() > maxLength ? clean.substring(0, maxLength) : clean;
    }

    /**
     * UNA sola notificación al día cuando al menos una cuenta ya generó ventas.
     * No se envía nada si aún no hay pedidos hoy.
     */
    private void pollDailySalesActivity(SharedPreferences saasPrefs) {
        String todayKey = getLimaDateKey();
        String lastNotifiedDate = saasPrefs.getString("last_daily_activity_date", "");
        if (todayKey.equals(lastNotifiedDate)) {
            return;
        }

        String startIso = getLimaStartOfDayIso();
        String url;
        try {
            url = API_DAILY_SALES_URL
                    + "?since=" + URLEncoder.encode(startIso, "UTF-8")
                    + "&limit=1000";
        } catch (Exception e) {
            return;
        }

        JSONArray orders = fetchJsonArray(url);
        if (orders == null || orders.length() == 0) {
            return;
        }

        Set<String> accountIds = new HashSet<>();
        Map<String, Integer> orderCounts = new LinkedHashMap<>();
        Map<String, Double> accountTotals = new LinkedHashMap<>();
        Map<String, Long> firstSaleByAccount = new HashMap<>();
        int orderCount = 0;
        double total = 0.0;
        long firstSaleMillis = Long.MAX_VALUE;

        for (int i = 0; i < orders.length(); i++) {
            JSONObject order = orders.optJSONObject(i);
            if (order == null) continue;

            String status = order.optString("status", "");
            if ("cancelled".equalsIgnoreCase(status)) continue;

            String restaurantId = order.optString("restaurant_id", "").trim();
            if (restaurantId.isEmpty()) restaurantId = "sin_cuenta";
            accountIds.add(restaurantId);

            Integer previousCount = orderCounts.get(restaurantId);
            orderCounts.put(restaurantId, previousCount == null ? 1 : previousCount + 1);

            double orderTotal = order.optDouble("total", 0.0);
            Double previousTotal = accountTotals.get(restaurantId);
            accountTotals.put(restaurantId, (previousTotal == null ? 0.0 : previousTotal) + orderTotal);

            long createdMillis = parseIsoDate(order.optString("created_at", ""));
            if (createdMillis > 0) {
                Long previousFirstSale = firstSaleByAccount.get(restaurantId);
                if (previousFirstSale == null || createdMillis < previousFirstSale) {
                    firstSaleByAccount.put(restaurantId, createdMillis);
                }
                if (createdMillis < firstSaleMillis) {
                    firstSaleMillis = createdMillis;
                }
            }

            orderCount++;
            total += orderTotal;
        }

        if (orderCounts.isEmpty()) {
            return;
        }

        Map<String, RestaurantInfo> restaurantInfo = resolveRestaurantInfo(accountIds);
        Map<String, String> ownerNames = resolveOwnerNames(accountIds);

        // Ranking: solo las 3 cuentas con mayor monto vendido hoy.
        List<Map.Entry<String, Double>> ranking = new ArrayList<>(accountTotals.entrySet());
        Collections.sort(ranking, (a, b) -> Double.compare(b.getValue(), a.getValue()));

        int accountCount = ranking.size();
        String accountsLabel = accountCount == 1 ? "1 cuenta activa" : accountCount + " cuentas activas";
        String ordersLabel = orderCount == 1 ? "1 pedido" : orderCount + " pedidos";

        StringBuilder body = new StringBuilder();
        body.append(accountsLabel).append(" • ").append(ordersLabel)
                .append(" • S/ ").append(String.format(Locale.US, "%.2f", total));
        if (firstSaleMillis != Long.MAX_VALUE) {
            body.append("\nPrimera venta del día: ").append(formatLimaTime(firstSaleMillis));
        }

        int shown = 0;
        for (Map.Entry<String, Double> entry : ranking) {
            if (shown >= 3) break;

            String accountId = entry.getKey();
            double accountTotal = entry.getValue();
            int accountOrders = orderCounts.getOrDefault(accountId, 0);
            RestaurantInfo info = restaurantInfo.get(accountId);
            String accountName = info != null ? info.name : "";
            if (accountName.isEmpty()) {
                accountName = "sin_cuenta".equals(accountId)
                        ? "Cuenta sin identificar"
                        : "Cuenta " + (accountId.length() > 8 ? accountId.substring(0, 8) : accountId);
            }

            body.append("\n• ").append(accountName).append(" — ")
                    .append(accountOrders).append(accountOrders == 1 ? " pedido" : " pedidos")
                    .append(" • S/ ").append(String.format(Locale.US, "%.2f", accountTotal));

            StringBuilder detail = new StringBuilder();
            String ownerName = ownerNames.get(accountId);
            if (ownerName != null && !ownerName.isEmpty()) {
                detail.append("Dueño: ").append(ownerName);
            }
            if (info != null && !info.phone.isEmpty()) {
                if (detail.length() > 0) detail.append(" • ");
                detail.append("Tel: ").append(info.phone);
            }
            Long firstSale = firstSaleByAccount.get(accountId);
            if (firstSale != null) {
                if (detail.length() > 0) detail.append(" • ");
                detail.append("1ra venta: ").append(formatLimaTime(firstSale));
            }
            if (detail.length() > 0) {
                body.append("\n   ").append(detail);
            }
            shown++;
        }

        if (accountCount > 3) {
            body.append("\n• +").append(accountCount - 3).append(" cuentas más");
        }

        showOrderNotification(900001, "Ventas del día en Komi", body.toString());
        saasPrefs.edit().putString("last_daily_activity_date", todayKey).apply();
    }

    private Map<String, RestaurantInfo> resolveRestaurantInfo(Set<String> accountIds) {
        Map<String, RestaurantInfo> result = new HashMap<>();
        String filter = buildUuidFilter(accountIds, 10);
        if (filter.isEmpty()) return result;

        JSONArray restaurants = fetchJsonArray(
                API_RESTAURANTS_URL + "?ids=" + filter
        );
        if (restaurants == null) return result;

        for (int i = 0; i < restaurants.length(); i++) {
            JSONObject restaurant = restaurants.optJSONObject(i);
            if (restaurant == null) continue;
            String id = restaurant.optString("id", "").trim();
            if (id.isEmpty()) continue;

            RestaurantInfo info = new RestaurantInfo();
            info.name = trimTo(restaurant.optString("name", ""), 45);
            info.phone = trimTo(restaurant.optString("phone", ""), 25);
            result.put(id, info);
        }
        return result;
    }

    private Map<String, String> resolveOwnerNames(Set<String> accountIds) {
        Map<String, String> result = new HashMap<>();
        String filter = buildUuidFilter(accountIds, 10);
        if (filter.isEmpty()) return result;

        JSONArray owners = fetchJsonArray(
                API_OWNERS_URL + "?ids=" + filter
        );
        if (owners == null) return result;

        for (int i = 0; i < owners.length(); i++) {
            JSONObject owner = owners.optJSONObject(i);
            if (owner == null) continue;
            String restaurantId = owner.optString("restaurant_id", "").trim();
            String name = trimTo(owner.optString("name", ""), 40);
            if (!restaurantId.isEmpty() && !name.isEmpty() && !result.containsKey(restaurantId)) {
                result.put(restaurantId, name);
            }
        }
        return result;
    }

    private String buildUuidFilter(Set<String> ids, int max) {
        if (ids == null || ids.isEmpty()) return "";
        StringBuilder filter = new StringBuilder();
        int included = 0;
        for (String id : ids) {
            if (!looksLikeUuid(id)) continue;
            if (included >= max) break;
            if (included > 0) filter.append(",");
            filter.append(id);
            included++;
        }
        return filter.toString();
    }

    private boolean looksLikeUuid(String value) {
        return value != null && value.matches(
                "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
        );
    }

    private String formatLimaTime(String iso) {
        long millis = parseIsoDate(iso);
        if (millis <= 0) return "";
        return formatLimaTime(millis);
    }

    private String formatLimaTime(long millis) {
        if (millis <= 0) return "";
        SimpleDateFormat sdf = new SimpleDateFormat("HH:mm", Locale.US);
        sdf.setTimeZone(TimeZone.getTimeZone(LIMA_TIMEZONE));
        return sdf.format(new Date(millis));
    }

    private String roleLabel(String role) {
        if (role == null) return "";
        switch (role.toLowerCase().trim()) {
            case "owner": return "Dueño";
            case "admin": return "Administrador";
            case "cashier": return "Cajero";
            case "chef": return "Cocinero";
            case "staff": return "Mozo / Staff";
            case "superadmin": return "Super Admin";
            default: return role;
        }
    }

    /**
     * Notifica cada lote de usuarios nuevos. En el primer arranque solo guarda
     * el punto de control para no avisar de todo el historial.
     */
    private void pollNewRegisteredUsers(SharedPreferences saasPrefs) {
        String baseUrl = API_NEW_USERS_URL;
        String lastTimestamp = saasPrefs.getString("last_new_user_at", "");

        if (lastTimestamp == null || lastTimestamp.isEmpty()) {
            JSONArray initial = fetchJsonArray(baseUrl + "&limit=1");
            if (initial != null && initial.length() > 0) {
                String timestamp = initial.optJSONObject(0).optString("created_at", "");
                if (!timestamp.isEmpty()) {
                    saasPrefs.edit().putString("last_new_user_at", timestamp).apply();
                }
            }
            return;
        }

        String url;
        try {
            url = baseUrl + "&limit=20&created_at=gt." + URLEncoder.encode(lastTimestamp, "UTF-8");
        } catch (Exception e) {
            return;
        }

        JSONArray users = fetchJsonArray(url);
        if (users == null || users.length() == 0) {
            return;
        }

        long lastMillis = parseIsoDate(lastTimestamp);
        List<JSONObject> newUsers = new ArrayList<>();
        Set<String> restaurantIds = new HashSet<>();

        for (int i = 0; i < users.length(); i++) {
            JSONObject user = users.optJSONObject(i);
            if (user == null) continue;

            String userRole = user.optString("role", "").toLowerCase().trim();
            if (isSuperAdminRole(userRole)) continue;

            String createdAt = user.optString("created_at", "");
            if (!createdAt.isEmpty() && parseIsoDate(createdAt) < lastMillis) continue;

            newUsers.add(user);
            String restaurantId = user.optString("restaurant_id", "").trim();
            if (!restaurantId.isEmpty()) restaurantIds.add(restaurantId);
        }

        Map<String, RestaurantInfo> restaurantInfo = resolveRestaurantInfo(restaurantIds);
        List<String> details = new ArrayList<>();

        for (JSONObject user : newUsers) {
            String name = user.optString("name", "").trim();
            String email = trimTo(user.optString("email", ""), 45);
            String userRole = roleLabel(user.optString("role", ""));
            String restaurantId = user.optString("restaurant_id", "").trim();
            RestaurantInfo info = restaurantInfo.get(restaurantId);
            String restaurantName = info != null ? info.name : "";

            if (name.isEmpty()) name = email;
            if (name.isEmpty()) name = "Usuario sin nombre";

            StringBuilder detail = new StringBuilder();
            detail.append(name);
            if (!email.isEmpty() && !email.equalsIgnoreCase(name)) {
                detail.append(" (").append(email).append(")");
            }
            if (!userRole.isEmpty()) {
                detail.append(" — ").append(userRole);
            }
            if (restaurantName != null && !restaurantName.isEmpty()) {
                detail.append(" de ").append(restaurantName);
            }
            details.add(detail.toString());
        }

        String newestTimestamp = lastTimestamp;
        JSONObject newest = users.optJSONObject(0);
        if (newest != null) {
            String timestamp = newest.optString("created_at", "");
            if (!timestamp.isEmpty()) newestTimestamp = timestamp;
        }

        int count = details.size();
        if (count > 0) {
            String title = count == 1
                    ? "Nuevo usuario registrado"
                    : count + " nuevos usuarios registrados";

            StringBuilder body = new StringBuilder();
            for (int i = 0; i < Math.min(3, count); i++) {
                if (i > 0) body.append("\n");
                body.append(count > 1 ? "• " : "").append(details.get(i));
            }
            if (count > 3) {
                body.append("\n• +").append(count - 3).append(" más");
            }

            showOrderNotification(900002, title, body.toString());
        }

        saasPrefs.edit().putString("last_new_user_at", newestTimestamp).apply();
    }

    /**
     * Notifica cuando alguien pulsa un botón de WhatsApp en cualquier página web.
     * Los eventos se registran desde el navegador en la tabla saas_activity_events.
     */
    private void pollWhatsAppClicks(SharedPreferences saasPrefs) {
        String baseUrl = API_WHATSAPP_URL;
        String lastTimestamp = saasPrefs.getString("last_whatsapp_click_at", "");

        if (lastTimestamp == null || lastTimestamp.isEmpty()) {
            JSONArray initial = fetchJsonArray(baseUrl + "&limit=1");
            if (initial != null && initial.length() > 0) {
                String timestamp = initial.optJSONObject(0).optString("created_at", "");
                if (!timestamp.isEmpty()) {
                    saasPrefs.edit().putString("last_whatsapp_click_at", timestamp).apply();
                }
            }
            return;
        }

        String url;
        try {
            url = baseUrl + "&limit=20&created_at=gt." + URLEncoder.encode(lastTimestamp, "UTF-8");
        } catch (Exception e) {
            return;
        }

        JSONArray events = fetchJsonArray(url);
        if (events == null || events.length() == 0) {
            return;
        }

        List<String> details = new ArrayList<>();

        for (int i = 0; i < events.length(); i++) {
            JSONObject event = events.optJSONObject(i);
            if (event == null) continue;

            String pagePath = trimTo(event.optString("page_path", ""), 80);
            String source = trimTo(event.optString("source", ""), 40);
            String time = formatLimaTime(event.optString("created_at", ""));
            if (pagePath.isEmpty()) pagePath = "/";

            StringBuilder detail = new StringBuilder();
            detail.append(pagePath);
            if (!source.isEmpty()) {
                detail.append(" (").append(source).append(")");
            }
            if (!time.isEmpty()) {
                detail.append(" — ").append(time);
            }

            JSONObject metadata = event.optJSONObject("metadata");
            if (metadata != null) {
                int items = metadata.optInt("items", 0);
                double eventTotal = metadata.optDouble("total", 0.0);
                if (items > 0 || eventTotal > 0) {
                    detail.append("\n   Pedido: ").append(items)
                            .append(items == 1 ? " producto" : " productos")
                            .append(" • S/ ").append(String.format(Locale.US, "%.2f", eventTotal));
                }
            }

            details.add(detail.toString());
        }

        String newestTimestamp = lastTimestamp;
        JSONObject newest = events.optJSONObject(0);
        if (newest != null) {
            String timestamp = newest.optString("created_at", "");
            if (!timestamp.isEmpty()) newestTimestamp = timestamp;
        }

        int count = details.size();
        if (count > 0) {
            String title = count == 1
                    ? "Botón WhatsApp presionado"
                    : count + " clics de WhatsApp";

            StringBuilder body = new StringBuilder();
            for (int i = 0; i < Math.min(3, count); i++) {
                if (i > 0) body.append("\n");
                body.append(count > 1 ? "• " : "").append(details.get(i));
            }
            if (count > 3) {
                body.append("\n• +").append(count - 3).append(" más");
            }

            showOrderNotification(900003, title, body.toString());
        }

        saasPrefs.edit().putString("last_whatsapp_click_at", newestTimestamp).apply();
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

    private boolean evaluateOrders(JSONArray orders, String currentRole) {
        // Clasificación estricta de roles:
        boolean isChef = currentRole.equals("chef") || currentRole.contains("cocin");
        boolean isCashier = currentRole.equals("cashier") || currentRole.contains("caj");
        boolean isOwnerOrAdmin = currentRole.equals("owner") || currentRole.equals("admin") || currentRole.equals("superadmin") || currentRole.contains("dueñ") || currentRole.contains("duen") || currentRole.contains("administrador");
        boolean isWaiter = currentRole.equals("staff") || currentRole.equals("waiter") || currentRole.contains("meser") || currentRole.contains("moz");

        // Si el rol no coincide con personal del restaurante, no emitir alertas
        if (!isChef && !isCashier && !isOwnerOrAdmin && !isWaiter) {
            return false;
        }

        boolean hasChanges = false;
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

            if (!isInitialPoll && (prevStatus == null || !status.equals(prevStatus) || (prevPaymentStatus != null && !paymentStatus.equals(prevPaymentStatus)))) {
                hasChanges = true;
            }

            // Durante la primera consulta tras iniciar o cambiar de restaurante, solo guardamos estados actuales
            if (isInitialPoll) {
                continue;
            }

            // Datos del pedido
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
                // Verificar que haya sido creado recientemente (últimos 5 minutos)
                if (createdTime == 0 || (now - createdTime) < 300000) {
                    isNewOrder = true;
                }
            }

            if (isNewOrder) {
                int notifId = Math.abs(orderId.hashCode()) + 1000;

                if (isChef) {
                    // Para COCINERO: Nueva comanda pendiente de preparar
                    String title = isTakeaway ? "Nueva Comanda: Para Llevar" : ("Nueva Comanda: " + tableLabel);
                    StringBuilder body = new StringBuilder();
                    if (isTakeaway) {
                        body.append("Pedido para: ").append(forName);
                    } else {
                        body.append(tableLabel);
                        if (!customerName.isEmpty()) body.append(" (Cliente: ").append(customerName).append(")");
                    }
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                    body.append("\nNueva orden pendiente en cocina");
                    showOrderNotification(notifId, title, body.toString());

                } else if (isCashier) {
                    // Para CAJERO: Nuevo pedido registrado
                    String title = isTakeaway ? "Nuevo Pedido: Para Llevar" : ("Nuevo Pedido: " + tableLabel);
                    StringBuilder body = new StringBuilder();
                    body.append(isTakeaway ? ("Pedido para: " + forName) : tableLabel);
                    if (!totalStr.isEmpty()) body.append(" • Total: S/ ").append(totalStr);
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                    showOrderNotification(notifId, title, body.toString());

                } else if (isOwnerOrAdmin) {
                    // Para DUEÑO / ADMIN: Supervisión de nuevos pedidos
                    String title = isTakeaway 
                        ? ("Nuevo Pedido: Para Llevar" + (!totalStr.isEmpty() ? (" • S/ " + totalStr) : ""))
                        : ("Nuevo Pedido: " + tableLabel + (!totalStr.isEmpty() ? (" • S/ " + totalStr) : ""));
                    StringBuilder body = new StringBuilder();
                    body.append(isTakeaway ? ("Pedido para: " + forName) : tableLabel);
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                    showOrderNotification(notifId, title, body.toString());
                }
                // NOTA: Los mozos (isWaiter) NO reciben alerta de nueva orden porque ellos mismos la tomaron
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

                if (isWaiter) {
                    // Para MESERO: Platos listos para recoger y servir
                    String title;
                    StringBuilder body = new StringBuilder();

                    if (isTakeaway) {
                        title = "Pedido Listo: Para Llevar";
                        body.append("Pedido para: ").append(forName);
                        if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                        if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                        body.append("\nListo para empaquetar y entregar");
                    } else {
                        title = "Plato Listo: " + tableLabel;
                        body.append(tableLabel);
                        if (!customerName.isEmpty()) body.append(" (Cliente: ").append(customerName).append(")");
                        if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                        if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                        body.append("\nListo para recoger y servir");
                    }
                    showOrderNotification(notifId, title, body.toString());

                } else if (isCashier) {
                    // Para CAJERO: Aviso de que cocina despachó la comanda
                    String title = isTakeaway ? "Comanda Lista: Para Llevar" : ("Comanda Lista: " + tableLabel);
                    StringBuilder body = new StringBuilder();
                    body.append(isTakeaway ? ("Pedido para: " + forName) : tableLabel);
                    if (!totalStr.isEmpty()) body.append(" • Total: S/ ").append(totalStr);
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                    body.append("\nPlatos listos en despacho.");
                    showOrderNotification(notifId, title, body.toString());

                } else if (isOwnerOrAdmin) {
                    // Para DUEÑO: Despacho completado
                    String title = isTakeaway ? "Comanda Despachada: Para Llevar" : ("Comanda Despachada: " + tableLabel);
                    StringBuilder body = new StringBuilder();
                    body.append(isTakeaway ? ("Pedido para: " + forName) : tableLabel);
                    if (!totalStr.isEmpty()) body.append(" • S/ ").append(totalStr);
                    if (!waiterName.isEmpty()) body.append(" • Mozo: ").append(waiterName);
                    if (dishesSummary.length() > 0) body.append("\n").append(dishesSummary);
                    showOrderNotification(notifId, title, body.toString());
                }
                // NOTA: El cocinero (isChef) NUNCA recibe alerta de plato servido porque él fue quien lo preparó
            }

            // -------------------------------------------------------------
            // CONDICIÓN 3: COBRO REGISTRADO ("paid")
            // -------------------------------------------------------------
            boolean transitionedToPaid = "paid".equalsIgnoreCase(paymentStatus) && !"paid".equalsIgnoreCase(prevPaymentStatus);
            if (transitionedToPaid && prevPaymentStatus != null) {
                // Alerta de pago para Cajero, Dueño/Admin y Mesero
                if (isCashier || isOwnerOrAdmin || isWaiter) {
                    int notifId = Math.abs(orderId.hashCode()) + 3000;
                    String title = isTakeaway ? "Cobro Registrado: Para Llevar" : ("Cobro Registrado: " + tableLabel);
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
                String title = isTakeaway ? "Comanda Anulada: Para Llevar" : ("Comanda Anulada: " + tableLabel);
                StringBuilder body = new StringBuilder();
                body.append(isTakeaway ? ("Pedido para: " + forName) : tableLabel);
                body.append("\nCocina: No preparar esta orden.");
                showOrderNotification(notifId, title, body.toString());
            }
        }

        if (isInitialPoll) {
            isInitialPoll = false;
        }
        return hasChanges;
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

        // Forzar vibración en el hardware físico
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
        boolean isLoggedIn = prefs.getBoolean("is_logged_in", false);
        String role = prefs.getString("role", "").toLowerCase().trim();
        String waiterName = prefs.getString("waiter_name", "").trim();
        String restName = prefs.getString("restaurant_name", "").trim();
        if (restName.isEmpty()) {
            restName = prefs.getString("restaurant_slug", "").trim();
        }

        String roleDisplay = "Staff";
        String actionSub;

        if (!isLoggedIn || role.isEmpty()) {
            roleDisplay = "Sesión requerida";
            actionSub = "Inicia sesión en Komi para activar alertas";
        } else if (role.equals("chef") || role.contains("cocin")) {
            roleDisplay = "Cocina";
            actionSub = (!restName.isEmpty() ? (restName + " • ") : "") + "Alertas de nuevas comandas";
        } else if (role.equals("cashier") || role.contains("caj")) {
            roleDisplay = "Caja";
            actionSub = (!restName.isEmpty() ? (restName + " • ") : "") + "Alertas de pedidos y cobros";
        } else if (isSuperAdminRole(role)) {
            roleDisplay = "Super Admin";
            actionSub = "Monitoreo global: ventas, usuarios y WhatsApp";
        } else if (role.equals("owner") || role.contains("dueñ") || role.contains("duen")) {
            roleDisplay = "Dueño";
            actionSub = (!restName.isEmpty() ? (restName + " • ") : "") + "Supervisión en tiempo real";
        } else if (role.equals("admin") || role.equals("superadmin") || role.contains("administrador")) {
            roleDisplay = "Administrador";
            actionSub = (!restName.isEmpty() ? (restName + " • ") : "") + "Supervisión en tiempo real";
        } else {
            roleDisplay = "Mozo";
            actionSub = (!restName.isEmpty() ? (restName + " • ") : "") + "Alertas de platos listos";
        }

        String title = "Komi • " + roleDisplay + (!waiterName.isEmpty() ? (" (" + waiterName + ")") : "");

        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            this,
            0,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
        );

        // Notificación de Foreground Service SILENCIOSA y OCULTA en la pantalla de bloqueo (estilo WhatsApp)
        // No vibra, no suena, no muestra icono en la barra de estado y no aparece en la pantalla de bloqueo.
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_SERVICE_ID)
            .setContentTitle("Komi Staff")
            .setContentText("Sincronización en segundo plano")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(false)
            .setVisibility(NotificationCompat.VISIBILITY_SECRET)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setShowWhen(false)
            .setContentIntent(pendingIntent);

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

        // Estilo WhatsApp: Inmediatamente remover la notificación persistente.
        // Solo se mostrarán alertas cuando ocurra un evento o pedido real (vía showOrderNotification).
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(Service.STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
            NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                manager.cancel(SERVICE_NOTIFICATION_ID);
            }
        } catch (Exception ignored) {}
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;

            // Purgar canal anterior para limpiar cualquier configuración persistente en el dispositivo
            try {
                manager.deleteNotificationChannel("komi_service_channel");
            } catch (Exception ignored) {}

            // Canal 1: Servicio en segundo plano (completamente silencioso y oculto en pantalla de bloqueo)
            NotificationChannel serviceChannel = new NotificationChannel(
                CHANNEL_SERVICE_ID,
                "Servicio Silencioso en Segundo Plano",
                NotificationManager.IMPORTANCE_MIN
            );
            serviceChannel.setDescription("Mantiene activa la recepción de pedidos en segundo plano sin interrumpir");
            serviceChannel.setShowBadge(false);
            serviceChannel.enableVibration(false);
            serviceChannel.enableLights(false);
            serviceChannel.setSound(null, null);
            serviceChannel.setLockscreenVisibility(Notification.VISIBILITY_SECRET);
            manager.createNotificationChannel(serviceChannel);

            // Canal 2: Alertas de Pedidos y Cocina (Alta Prioridad estilo WhatsApp)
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
