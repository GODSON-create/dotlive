package cv.dotlive.app;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        int darkEmerald = Color.parseColor("#07130F");
        EdgeToEdge.enable(
            this,
            SystemBarStyle.dark(darkEmerald),
            SystemBarStyle.dark(darkEmerald)
        );

        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }

        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new DotNativeShellBridge(), "DotNativeShell");
            View webViewParent = (View) getBridge().getWebView().getParent();
            if (webViewParent != null) {
                webViewParent.setBackgroundColor(darkEmerald);
                ViewCompat.setOnApplyWindowInsetsListener(webViewParent, (view, windowInsets) -> {
                    Insets bars = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                    );
                    view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                    return windowInsets;
                });
            }
        }
    }

    private final class DotNativeShellBridge {
        @JavascriptInterface
        public void reconnect() {
            runOnUiThread(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    String serverUrl = getBridge().getServerUrl();
                    getBridge().getWebView().loadUrl(
                        serverUrl != null && !serverUrl.isEmpty()
                            ? serverUrl
                            : "https://www.dotlive.cv"
                    );
                }
            });
        }
    }
}
