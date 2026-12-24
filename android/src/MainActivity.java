package app.supermarket.expenses;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import java.io.OutputStream;

/**
 * Shows the bundled web app (docs/) offline. The app has no internet permission.
 * No lambdas here: the dex tool used by build.sh does not support them.
 */
public class MainActivity extends Activity {
    private static final int SAVE = 1, OPEN = 2;
    private WebView web;
    private String pendingText;
    private ValueCallback<Uri[]> pendingFile;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pendingFile != null) pendingFile.onReceiveValue(null);
                pendingFile = cb;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try {
                    startActivityForResult(i, OPEN);
                } catch (ActivityNotFoundException e) {
                    pendingFile = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    private class Bridge {
        @JavascriptInterface
        public void saveFile(final String name, final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pendingText = text;
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("application/json").putExtra(Intent.EXTRA_TITLE, name);
                    try {
                        startActivityForResult(i, SAVE);
                    } catch (ActivityNotFoundException e) {
                        saved(false);
                    }
                }
            });
        }
    }

    private void saved(boolean ok) {
        pendingText = null;
        web.evaluateJavascript("onFileSaved(" + ok + ")", null);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == OPEN && pendingFile != null) {
            pendingFile.onReceiveValue(uri == null ? null : new Uri[] {uri});
            pendingFile = null;
        } else if (request == SAVE) {
            if (uri == null) {
                pendingText = null; // cancelled by the user
                return;
            }
            boolean ok = false;
            if (pendingText != null) {
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    out.write(pendingText.getBytes("UTF-8"));
                    ok = true;
                } catch (Exception e) {
                    ok = false;
                }
            }
            saved(ok);
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("onBack()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) finish();
            }
        });
    }
}
