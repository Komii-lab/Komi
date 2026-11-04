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

    public KomiNativeBridge(Context context) {
        this.context = context.getApplicationContext();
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
        Log.i(TAG, "setSessionData -> restId=" + restaurantId + ", slug=" + restaurantSlug + ", role=" + role + ", user=" + userName);

        SharedPreferences prefs = context.getSharedPreferences(KomiNotificationService.PREFS_NAME, Context.MODE_PRIVATE);
        SharedPreferences.Editor editor = prefs.edit();

        editor.putBoolean("is_logged_in", true);
        editor.putString("restaurant_id", restaurantId != null ? restaurantId.trim() : "");
        editor.putString("restaurant_slug", restaurantSlug != null ? restaurantSlug.trim() : "");
        editor.putString("restaurant_name", restaurantName != null ? restaurantName.trim() : "");
        editor.putString("role", role != null ? role.trim().toLowerCase() : "");
        editor.putString("waiter_name", userName != null ? userName.trim() : "");
        editor.putString("waiter_id", userId != null ? userId.trim() : "");
        editor.putString("waiter_email", userEmail != null ? userEmail.trim().toLowerCase() : "");
        editor.apply();

        // Notificar al servicio que se actualizó la sesión para refrescar el monitoreo
        Intent serviceIntent = new Intent(context, KomiNotificationService.class);
        serviceIntent.setAction(KomiNotificationService.ACTION_SYNC_SESSION);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent);
            } else {
                context.startService(serviceIntent);
            }
        } catch (Exception e) {
            Log.e(TAG, "Error iniciando KomiNotificationService: " + e.getMessage());
        }
    }

    @JavascriptInterface
    public void setStaffSession(String restaurantId, String role, String waiterName, String waiterId) {
        setSessionData(restaurantId, "", "", role, waiterName, waiterId);
    }

    @JavascriptInterface
    public void setStaffSessionWithCookie(String restaurantId, String role, String waiterName, String waiterId, String sessionCookie) {
        setSessionData(restaurantId, "", "", role, waiterName, waiterId);
    }

    @JavascriptInterface
    public void clearSession() {
        Log.i(TAG, "clearSession: Sesión cerrada en la app, limpiando datos nativos...");
        SharedPreferences prefs = context.getSharedPreferences(KomiNotificationService.PREFS_NAME, Context.MODE_PRIVATE);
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
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent);
            } else {
                context.startService(intent);
            }
        } catch (Exception e) {
            Log.e(TAG, "Error enviando notificación local: " + e.getMessage());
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
}
