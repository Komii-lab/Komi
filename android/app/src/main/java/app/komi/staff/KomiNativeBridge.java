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

    @JavascriptInterface
    public void setStaffSession(String restaurantId, String role, String waiterName, String waiterId) {
        setStaffSessionWithCookie(restaurantId, role, waiterName, waiterId, "");
    }

    @JavascriptInterface
    public void setStaffSessionWithCookie(String restaurantId, String role, String waiterName, String waiterId, String sessionCookie) {
        Log.i(TAG, "setStaffSession: restId=" + restaurantId + ", role=" + role + ", waiter=" + waiterName);

        SharedPreferences prefs = context.getSharedPreferences(KomiNotificationService.PREFS_NAME, Context.MODE_PRIVATE);
        SharedPreferences.Editor editor = prefs.edit();
        if (restaurantId != null && !restaurantId.trim().isEmpty()) {
            editor.putString("restaurant_id", restaurantId.trim());
        }
        if (role != null) editor.putString("role", role.trim());
        if (waiterName != null) editor.putString("waiter_name", waiterName.trim());
        if (waiterId != null) editor.putString("waiter_id", waiterId.trim());
        if (sessionCookie != null && !sessionCookie.trim().isEmpty()) {
            editor.putString("session_cookie", sessionCookie.trim());
        }
        editor.apply();

        // Arrancar el servicio de monitoreo en segundo plano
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

    @JavascriptInterface
    public void stopBackgroundService() {
        Log.i(TAG, "Deteniendo servicio en segundo plano por logout...");
        SharedPreferences prefs = context.getSharedPreferences(KomiNotificationService.PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().clear().apply();

        Intent serviceIntent = new Intent(context, KomiNotificationService.class);
        serviceIntent.setAction(KomiNotificationService.ACTION_STOP_SERVICE);
        try {
            context.stopService(serviceIntent);
        } catch (Exception e) {
            Log.e(TAG, "Error deteniendo servicio: " + e.getMessage());
        }
    }
}
