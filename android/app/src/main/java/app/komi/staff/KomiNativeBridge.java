package app.komi.staff;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Vibrator;
import android.os.VibrationEffect;
import android.util.Log;
import android.webkit.JavascriptInterface;

public class KomiNativeBridge {

    private static final String TAG = "KomiNativeBridge";
    private final Context context;
    private android.app.Activity activity;

    public KomiNativeBridge(Context context) {
        this.context = context.getApplicationContext();
        if (context instanceof android.app.Activity) {
            this.activity = (android.app.Activity) context;
        }
    }

    /**
     * Sincronización completa de sesión multi-rol y multi-tenant
     */
    @JavascriptInterface
    public void setSessionData(String restaurantId, String restaurantSlug, String restaurantName, String role, String userName, String userId) {
        saveSession(restaurantId, restaurantSlug, restaurantName, role, userName, userId, "");
    }

    /**
     * Igual que setSessionData pero incluye el email: el servidor lo usa para
     * verificar el rol real del usuario contra admin_users.
     */
    @JavascriptInterface
    public void setSessionDataWithEmail(String restaurantId, String restaurantSlug, String restaurantName, String role, String userName, String userId, String userEmail) {
        saveSession(restaurantId, restaurantSlug, restaurantName, role, userName, userId, userEmail);
    }

    private void saveSession(String restaurantId, String restaurantSlug, String restaurantName, String role, String userName, String userId, String userEmail) {
        String cleanRestId = restaurantId != null ? restaurantId.trim() : "";
        String cleanRestSlug = restaurantSlug != null ? restaurantSlug.trim() : "";
        String cleanRestName = restaurantName != null ? restaurantName.trim() : "";
        String cleanRole = role != null ? role.trim().toLowerCase() : "";
        String cleanUserName = userName != null ? userName.trim() : "";
        String cleanUserId = userId != null ? userId.trim() : "";
        String cleanEmail = userEmail != null ? userEmail.trim().toLowerCase() : "";

        SharedPreferences prefs = context.getSharedPreferences(KomiNotificationService.PREFS_NAME, Context.MODE_PRIVATE);
        boolean prevLoggedIn = prefs.getBoolean("is_logged_in", false);
        String prevRestId = prefs.getString("restaurant_id", "");
        String prevRestSlug = prefs.getString("restaurant_slug", "");
        String prevRestName = prefs.getString("restaurant_name", "");
        String prevRole = prefs.getString("role", "");
        String prevUserName = prefs.getString("waiter_name", "");
        String prevUserId = prefs.getString("waiter_id", "");
        String prevEmail = prefs.getString("waiter_email", "");

        boolean unchanged = prevLoggedIn
            && cleanRestId.equals(prevRestId)
            && cleanRestSlug.equals(prevRestSlug)
            && cleanRestName.equals(prevRestName)
            && cleanRole.equals(prevRole)
            && cleanUserName.equals(prevUserName)
            && cleanUserId.equals(prevUserId)
            && cleanEmail.equals(prevEmail);

        if (unchanged) {
            // Datos de sesión idénticos: evitar spamear startForegroundService cada 2 segundos
            return;
        }

        Log.i(TAG, "setSessionData (actualizado) -> restId=" + cleanRestId + ", role=" + cleanRole + ", user=" + cleanUserName);

        SharedPreferences.Editor editor = prefs.edit();
        editor.putBoolean("is_logged_in", true);
        editor.putString("restaurant_id", cleanRestId);
        editor.putString("restaurant_slug", cleanRestSlug);
        editor.putString("restaurant_name", cleanRestName);
        editor.putString("role", cleanRole);
        editor.putString("waiter_name", cleanUserName);
        editor.putString("waiter_id", cleanUserId);
        editor.putString("waiter_email", cleanEmail);
        editor.apply();

        // Notificar al servicio que se actualizó la sesión para refrescar el monitoreo
        Intent serviceIntent = new Intent(context, KomiNotificationService.class);
        serviceIntent.setAction(KomiNotificationService.ACTION_SYNC_SESSION);
        try {
            context.startService(serviceIntent);
        } catch (Exception e) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(serviceIntent);
                }
            } catch (Exception ex) {
                Log.e(TAG, "Error iniciando KomiNotificationService: " + ex.getMessage());
            }
        }
    }

    @JavascriptInterface
    public void setSessionToken(String token) {
        String cleanToken = token != null ? token.trim() : "";
        SharedPreferences prefs = context.getSharedPreferences(KomiNotificationService.PREFS_NAME, Context.MODE_PRIVATE);
        String prevToken = prefs.getString("auth_token", "");
        if (cleanToken.equals(prevToken)) {
            return;
        }
        SharedPreferences.Editor editor = prefs.edit();
        if (cleanToken.isEmpty()) {
            editor.remove("auth_token");
        } else {
            editor.putString("auth_token", cleanToken);
        }
        editor.apply();
    }

    @JavascriptInterface
    public void setStaffSession(String restaurantId, String role, String waiterName, String waiterId) {
        setSessionData(restaurantId, "", "", role, waiterName, waiterId);
    }

    @JavascriptInterface
    public void setStaffSessionWithCookie(String restaurantId, String role, String waiterName, String waiterId, String sessionCookie) {
        if (sessionCookie != null && !sessionCookie.trim().isEmpty()) {
            setSessionToken(sessionCookie);
        }
        setSessionData(restaurantId, "", "", role, waiterName, waiterId);
    }

    @JavascriptInterface
    public void clearSession() {
        SharedPreferences prefs = context.getSharedPreferences(KomiNotificationService.PREFS_NAME, Context.MODE_PRIVATE);
        boolean wasLoggedIn = prefs.getBoolean("is_logged_in", false);
        boolean hasAuthToken = !prefs.getString("auth_token", "").isEmpty();
        if (!wasLoggedIn && !hasAuthToken) {
            return;
        }
        Log.i(TAG, "clearSession: Sesión cerrada en la app, limpiando datos nativos...");
        prefs.edit().clear().apply();

        Intent serviceIntent = new Intent(context, KomiNotificationService.class);
        serviceIntent.setAction(KomiNotificationService.ACTION_STOP_SERVICE);
        try {
            context.stopService(serviceIntent);
        } catch (Exception ignored) {}
    }

    @JavascriptInterface
    public void stopBackgroundService() {
        clearSession();
    }

    @JavascriptInterface
    public void showLocalNotification(String title, String message, String type, String tableNumber) {
        Intent intent = new Intent(context, KomiNotificationService.class);
        intent.setAction(KomiNotificationService.ACTION_SHOW_NOTIFICATION);
        intent.putExtra("title", title != null ? title : "Aviso de Cocina");
        intent.putExtra("message", message != null ? message : "");
        intent.putExtra("type", type != null ? type : "order_ready");
        intent.putExtra("tableNumber", tableNumber != null ? tableNumber : "");
        try {
            context.startService(intent);
        } catch (Exception e) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(intent);
                }
            } catch (Exception ex) {
                Log.e(TAG, "Error enviando notificación local: " + ex.getMessage());
            }
        }
    }

    @JavascriptInterface
    public void vibrate(int durationMs) {
        try {
            Vibrator vibrator = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator != null && vibrator.hasVibrator()) {
                int duration = durationMs > 0 ? durationMs : 350;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    vibrator.vibrate(duration);
                }
            }
        } catch (Exception ignored) {}
    }

    /**
     * Imprime un documento HTML en Android mediante PrintManager nativo.
     * Compatible con impresoras térmicas, Bluetooth, WiFi y guardado en PDF.
     */
    @JavascriptInterface
    public void printHtml(final String htmlContent, final String jobName) {
        new android.os.Handler(android.os.Looper.getMainLooper()).post(new Runnable() {
            @Override
            public void run() {
                try {
                    Context targetContext = activity != null ? activity : context;
                    android.webkit.WebView printWebView = new android.webkit.WebView(targetContext);
                    printWebView.setWebViewClient(new android.webkit.WebViewClient() {
                        @Override
                        public void onPageFinished(android.webkit.WebView view, String url) {
                            try {
                                Context ctx = activity != null ? activity : context;
                                android.print.PrintManager printManager =
                                    (android.print.PrintManager) ctx.getSystemService(Context.PRINT_SERVICE);
                                if (printManager != null) {
                                    String name = (jobName != null && !jobName.isEmpty()) ? jobName : "Ticket_Komi";
                                    android.print.PrintDocumentAdapter printAdapter = view.createPrintDocumentAdapter(name);
                                    printManager.print(
                                        name,
                                        printAdapter,
                                        new android.print.PrintAttributes.Builder().build()
                                    );
                                }
                            } catch (Exception e) {
                                Log.e(TAG, "Error invocando PrintManager: " + e.getMessage());
                            }
                        }
                    });
                    printWebView.loadDataWithBaseURL(null, htmlContent, "text/html", "utf-8", null);
                } catch (Exception e) {
                    Log.e(TAG, "Error en printHtml: " + e.getMessage());
                }
            }
        });
    }

    /**
     * Petición HTTP POST nativa en segundo plano que elude restricciones de CORS en WebView.
     */
    @JavascriptInterface
    public String nativePost(String urlString, String jsonBody) {
        return nativeRequest("POST", urlString, jsonBody, "");
    }

    /**
     * Petición HTTP nativa multi-método (GET, POST, PATCH, etc.) que elude restricciones de CORS.
     */
    @JavascriptInterface
    public String nativeRequest(String method, String urlString, String jsonBody, String bearerToken) {
        java.net.HttpURLConnection conn = null;
        try {
            java.net.URL url = new java.net.URL(urlString);
            conn = (java.net.HttpURLConnection) url.openConnection();
            String upperMethod = (method != null && !method.isEmpty()) ? method.toUpperCase().trim() : "GET";
            conn.setRequestMethod(upperMethod);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setRequestProperty("Accept", "application/json");
            if (bearerToken != null && !bearerToken.isEmpty()) {
                conn.setRequestProperty("Authorization", "Bearer " + bearerToken.trim());
            }
            try {
                SharedPreferences prefs = context.getSharedPreferences(KomiNotificationService.PREFS_NAME, Context.MODE_PRIVATE);
                String restId = prefs.getString("restaurant_id", "");
                if (restId != null && !restId.isEmpty()) {
                    conn.setRequestProperty("x-restaurant-id", restId.trim());
                    conn.setRequestProperty("x-account-id", restId.trim());
                }
            } catch (Exception ignored) {}
            conn.setConnectTimeout(12000);
            conn.setReadTimeout(15000);

            if (jsonBody != null && !jsonBody.isEmpty() && !"GET".equals(upperMethod)) {
                conn.setDoOutput(true);
                byte[] input = jsonBody.getBytes(java.nio.charset.StandardCharsets.UTF_8);
                try (java.io.OutputStream os = conn.getOutputStream()) {
                    os.write(input, 0, input.length);
                }
            }

            int statusCode = conn.getResponseCode();
            java.io.InputStream is = (statusCode >= 200 && statusCode < 400)
                ? conn.getInputStream()
                : conn.getErrorStream();

            if (is == null) {
                return "{\"ok\":false,\"error\":\"Sin respuesta del servidor (" + statusCode + ")\"}";
            }

            try (java.io.BufferedReader br = new java.io.BufferedReader(
                    new java.io.InputStreamReader(is, java.nio.charset.StandardCharsets.UTF_8))) {
                StringBuilder response = new StringBuilder();
                String line;
                while ((line = br.readLine()) != null) {
                    response.append(line.trim());
                }
                return response.toString();
            }
        } catch (Exception e) {
            Log.e(TAG, "nativeRequest failed: " + e.getMessage(), e);
            return "{\"ok\":false,\"error\":\"Error de red móvil: " + e.getMessage() + "\"}";
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }
}
