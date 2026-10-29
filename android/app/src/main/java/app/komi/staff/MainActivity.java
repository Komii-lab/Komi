package app.komi.staff;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onStart() {
        super.onStart();
        // Redirigir al portal de staff / mozos / cocina si la app carga en la raíz
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            String url = webView.getUrl();
            if (url == null || url.isEmpty() || url.equals("https://komi-com.vercel.app") || url.equals("https://komi-com.vercel.app/")) {
                webView.loadUrl("https://komi-com.vercel.app/login");
            }
        }
    }
}
