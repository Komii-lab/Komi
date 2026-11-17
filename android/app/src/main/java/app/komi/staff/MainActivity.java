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
            webView.setFocusable(true);
            webView.setFocusableInTouchMode(true);

            // Habilitar almacenamiento web local y cookies persistentes
            android.webkit.WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setJavaScriptEnabled(true);

            android.webkit.CookieManager cookieManager = android.webkit.CookieManager.getInstance();
            cookieManager.setAcceptCookie(true);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                cookieManager.setAcceptThirdPartyCookies(webView, true);
            }

            webView.addJavascriptInterface(new KomiNativeBridge(this), "KomiNative");

            if (!isSyncLoopStarted) {
                isSyncLoopStarted = true;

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
            "    var raw = localStorage.getItem('@komi_staff_user_session') || localStorage.getItem('ventify-auth'); " +
            "    if (!raw) { " +
            "      window.KomiNative.clearSession(); " +
            "      return; " +
            "    } " +
            "    var parsed = JSON.parse(raw); " +
            "    var u = (parsed && parsed.state && parsed.state.user) ? parsed.state.user : parsed; " +
            "    if (!u || (!u.uid && !u.id)) { " +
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
            "    var uid = u.uid || u.id || ''; " +
            "    window.KomiNative.setSessionData(restId, restSlug, restName, role, name, uid); " +
            "  } catch(e) {} " +
            "})()";
        webView.evaluateJavascript(js, null);
    }

    private void checkAutoStartService() {
        android.content.Intent serviceIntent = new android.content.Intent(this, KomiNotificationService.class);
        serviceIntent.setAction(KomiNotificationService.ACTION_SYNC_SESSION);
        try {
            startService(serviceIntent);
        } catch (Exception e) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    startForegroundService(serviceIntent);
                }
            } catch (Exception ignored) {}
        }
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

    @Override
    public void onBackPressed() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            String currentUrl = webView.getUrl();
            if (webView.canGoBack() && currentUrl != null &&
                !currentUrl.endsWith("/login") &&
                !currentUrl.endsWith("/waiter") &&
                !currentUrl.endsWith("/chef") &&
                !currentUrl.endsWith("/admin") &&
                !currentUrl.endsWith("/cashier") &&
                !currentUrl.equals("https://localhost") &&
                !currentUrl.equals("https://localhost/") &&
                !currentUrl.endsWith("/index.html")) {
                webView.goBack();
                return;
            }
        }
        super.onBackPressed();
    }
}
