package app.komi.staff;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {

    private static final int PERMISSION_REQUEST_CODE = 1001;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestNativeAppPermissions();
        setupKomiNativeBridge();
        checkAutoStartService();
    }

    @Override
    public void onStart() {
        super.onStart();
        setupKomiNativeBridge();
        // Redirigir al portal de staff / mozos / cocina si la app carga en la raíz
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            String url = webView.getUrl();
            if (url == null || url.isEmpty() || url.equals("https://komi-com.vercel.app") || url.equals("https://komi-com.vercel.app/")) {
                webView.loadUrl("https://komi-com.vercel.app/login");
            }
        }
    }

    private void setupKomiNativeBridge() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.addJavascriptInterface(new KomiNativeBridge(this), "KomiNative");

            // Inyectar sincronizador automático cada 2.5 segundos para extraer la sesión de localStorage
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (getBridge() != null && getBridge().getWebView() != null) {
                            injectAuthSync(getBridge().getWebView());
                        }
                    } catch (Exception ignored) {}
                    new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(this, 2500);
                }
            }, 1200);
        }
    }

    private void injectAuthSync(WebView webView) {
        String js = "(function() { " +
            "  try { " +
            "    var raw = localStorage.getItem('ventify-auth'); " +
            "    if (raw && window.KomiNative) { " +
            "      var d = JSON.parse(raw); " +
            "      var u = d.state && d.state.user; " +
            "      if (u) { " +
            "        var restId = u.restaurantId || u.storeSlug || u.tenantId || u.accountId || ''; " +
            "        window.KomiNative.setStaffSessionWithCookie(restId, u.role || 'staff', u.name || '', u.uid || '', document.cookie || ''); " +
            "      } " +
            "    } " +
            "  } catch(e) {} " +
            "})()";
        webView.evaluateJavascript(js, null);
    }

    private void checkAutoStartService() {
        android.content.Intent serviceIntent = new android.content.Intent(this, KomiNotificationService.class);
        serviceIntent.setAction(KomiNotificationService.ACTION_SYNC_SESSION);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(serviceIntent);
            } else {
                startService(serviceIntent);
            }
        } catch (Exception ignored) {}
    }

    private void requestNativeAppPermissions() {
        List<String> permissions = new ArrayList<>();

        // 1. Notificaciones Push (Android 13+ / API 33+)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                permissions.add(Manifest.permission.POST_NOTIFICATIONS);
            }
        }

        // 2. Bluetooth LE (Android 12+ / API 31+)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_SCAN) != PackageManager.PERMISSION_GRANTED) {
                permissions.add(Manifest.permission.BLUETOOTH_SCAN);
            }
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
                permissions.add(Manifest.permission.BLUETOOTH_CONNECT);
            }
        } else {
            // Android 11 y anteriores: requiere ubicación para escaneo BLE
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                permissions.add(Manifest.permission.ACCESS_FINE_LOCATION);
            }
        }

        if (!permissions.isEmpty()) {
            ActivityCompat.requestPermissions(this, permissions.toArray(new String[0]), PERMISSION_REQUEST_CODE);
        }
    }
}
