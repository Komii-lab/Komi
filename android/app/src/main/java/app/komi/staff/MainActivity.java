package app.komi.staff;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {

    private static final int PERMISSION_REQUEST_CODE = 1001;
    private boolean isSyncLoopStarted = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        initFirebaseSafely();
        requestNativeAppPermissions();
        setupKomiNativeBridge();
        checkAutoStartService();
    }

    /**
     * Previene el cierre forzoso (crash) si Capacitor PushNotifications invoca FirebaseMessaging
     * sin que exista un archivo google-services.json configurado.
     */
    private void initFirebaseSafely() {
        try {
            Class<?> firebaseAppClass = Class.forName("com.google.firebase.FirebaseApp");
            java.lang.reflect.Method getAppsMethod = firebaseAppClass.getMethod("getApps", android.content.Context.class);
            List<?> apps = (List<?>) getAppsMethod.invoke(null, this);
            if (apps == null || apps.isEmpty()) {
                Class<?> optionsBuilderClass = Class.forName("com.google.firebase.FirebaseOptions$Builder");
                Object builder = optionsBuilderClass.getConstructor().newInstance();
                optionsBuilderClass.getMethod("setApplicationId", String.class).invoke(builder, "app.komi.staff");
                optionsBuilderClass.getMethod("setApiKey", String.class).invoke(builder, "AIzaSyDummyKeyForSafeInitializationKomi");
                optionsBuilderClass.getMethod("setProjectId", String.class).invoke(builder, "komi-staff");
                optionsBuilderClass.getMethod("setGcmSenderId", String.class).invoke(builder, "123456789012");
                Object options = optionsBuilderClass.getMethod("build").invoke(builder);

                Class<?> firebaseOptionsClass = Class.forName("com.google.firebase.FirebaseOptions");
                java.lang.reflect.Method initializeAppMethod = firebaseAppClass.getMethod("initializeApp", android.content.Context.class, firebaseOptionsClass);
                initializeAppMethod.invoke(null, this, options);
                Log.i("MainActivity", "FirebaseApp inicializado de forma segura con opciones fallback.");
            }
        } catch (Throwable t) {
            Log.w("MainActivity", "FirebaseApp safe init note: " + t.getMessage());
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        setupKomiNativeBridge();
        // Redirigir al portal de login si la app carga en la raíz sin ruta
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            String url = webView.getUrl();
            if (url == null || url.isEmpty() || url.equals("https://komi-com.vercel.app") || url.equals("https://komi-com.vercel.app/")) {
                webView.loadUrl("https://komi-com.vercel.app/login");
            }
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (getBridge() != null && getBridge().getWebView() != null) {
            injectAuthSync(getBridge().getWebView());
        }
    }

    private void setupKomiNativeBridge() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.addJavascriptInterface(new KomiNativeBridge(this), "KomiNative");

            if (!isSyncLoopStarted) {
                isSyncLoopStarted = true;

                // Resiliencia móvil: Manejo amigable de pantalla offline cuando se pierde conexión
                getBridge().addWebViewListener(new com.getcapacitor.WebViewListener() {
                    @Override
                    public void onReceivedError(WebView view) {
                        try {
                            String currentUrl = view != null ? view.getUrl() : null;
                            if (currentUrl == null || !currentUrl.contains("offline.html")) {
                                if (view != null) {
                                    view.loadUrl("file:///android_asset/public/offline.html");
                                }
                            }
                        } catch (Exception ignored) {}
                    }
                });

                // Sincronizar automáticamente cada 2 segundos para detectar cambios de usuario o logout
                new android.os.Handler(android.os.Looper.getMainLooper()).post(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            if (getBridge() != null && getBridge().getWebView() != null) {
                                injectAuthSync(getBridge().getWebView());
                            }
                        } catch (Exception ignored) {}
                        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(this, 2000);
                    }
                });
            }
        }
    }

    private void injectAuthSync(WebView webView) {
        String js = "(function() { " +
            "  try { " +
            "    if (!window.KomiNative) return; " +
            "    var raw = localStorage.getItem('ventify-auth'); " +
            "    if (!raw) { " +
            "      window.KomiNative.clearSession(); " +
            "      return; " +
            "    } " +
            "    var d = JSON.parse(raw); " +
            "    var u = d && d.state && d.state.user; " +
            "    var isLoggedIn = d && d.state && d.state.isLoggedIn; " +
            "    if (!u || !isLoggedIn || !u.uid) { " +
            "      window.KomiNative.clearSession(); " +
            "      return; " +
            "    } " +
            "    var path = (window.location && window.location.pathname) || ''; " +
            "    var role = (u.isSuperAdmin ? 'superadmin' : (u.role || '')).toLowerCase().trim(); " +
            "    if (!role || role === 'client') { " +
            "      if (path.indexOf('/chef') !== -1) role = 'chef'; " +
            "      else if (path.indexOf('/waiter') !== -1) role = 'staff'; " +
            "      else if (path.indexOf('/cashier') !== -1) role = 'cashier'; " +
            "      else if (path.indexOf('/super-admin') !== -1) role = 'superadmin'; " +
            "      else if (path.indexOf('/admin') !== -1 || path.indexOf('/owner') !== -1) role = 'admin'; " +
            "      else role = 'staff'; " +
            "    } " +
            "    var restId = u.restaurantId || u.tenantId || u.accountId || localStorage.getItem('active_account_id') || ''; " +
            "    var restSlug = u.storeSlug || localStorage.getItem('active_store_slug') || ''; " +
            "    var restName = u.restaurantName || ''; " +
            "    var name = u.name || ''; " +
            "    var uid = u.uid || ''; " +
            "    window.KomiNative.setSessionData(restId, restSlug, restName, role, name, uid); " +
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
