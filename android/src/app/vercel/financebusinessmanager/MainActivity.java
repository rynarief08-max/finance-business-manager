package app.vercel.financebusinessmanager;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ProgressBar;
import android.widget.Toast;

/** Shows the live site full screen and adds what a bare web view lacks: uploads, downloads, printing and copying. */
public class MainActivity extends Activity {
    private static final int PICK_FILE = 1;

    /** A web view ignores window.print() and may refuse clipboard writes, so both go through the app. */
    private static final String BRIDGE =
            "window.print=function(){AndroidApp.print()};"
            + "try{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:function(t){"
            + "AndroidApp.copy(String(t));return Promise.resolve()}}})}catch(e){}";

    private Uri site;
    private WebView web;
    private View offline;
    private ProgressBar progress;
    private ValueCallback<Uri[]> picking;
    private boolean failed;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.main);
        site = Uri.parse(getString(R.string.site_url));
        offline = findViewById(R.id.offline);
        progress = (ProgressBar) findViewById(R.id.progress);
        findViewById(R.id.retry).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { web.reload(); }
        });
        openWeb(state);
    }

    private void openWeb(Bundle state) {
        web = new WebView(this);
        ((ViewGroup) findViewById(R.id.root)).addView(web, 0, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener(new DownloadListener() {
            @Override public void onDownloadStart(String url, String agent, String disposition, String mime, long size) { download(url, agent, disposition, mime); }
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl(site.buildUpon().path("/home").build().toString());
    }

    private boolean onSite(Uri uri) {
        return uri != null && "https".equals(uri.getScheme()) && site.getHost().equals(uri.getHost());
    }

    private static boolean onMidtrans(Uri uri) {
        String host = uri == null ? null : uri.getHost();
        return host != null && "https".equals(uri.getScheme()) && (host.equals("midtrans.com") || host.endsWith(".midtrans.com"));
    }

    private void openOutside(Uri uri) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            toast(getString(R.string.no_app));
        }
    }

    private void download(String url, String agent, String disposition, String mime) {
        Uri uri = Uri.parse(url);
        String name = URLUtil.guessFileName(url, disposition, mime);
        try {
            DownloadManager.Request r = new DownloadManager.Request(uri)
                    .setTitle(name)
                    .setMimeType(mime)
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            // Only the site itself may receive the login cookie.
            if (onSite(uri)) {
                String cookie = CookieManager.getInstance().getCookie(url);
                if (cookie != null) r.addRequestHeader("Cookie", cookie);
            }
            r.addRequestHeader("User-Agent", agent);
            // Before Android 10 the shared Downloads folder needs a permission; the app's own folder does not.
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            else r.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, name);
            ((DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(r);
            toast(getString(R.string.downloading, name));
        } catch (RuntimeException e) {
            toast(getString(R.string.download_failed));
        }
    }

    private void toast(String text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK_FILE || picking == null) return;
        picking.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        picking = null;
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }

    private class Pages extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri to = request.getUrl();
            if (!request.isForMainFrame() || onSite(to) || onMidtrans(to)) return false;
            // Card checks move from Midtrans to the bank's page and back, so that journey stays in the app.
            if ("https".equals(to.getScheme()) && view.getUrl() != null && !onSite(Uri.parse(view.getUrl()))) return false;
            openOutside(to);
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap icon) { failed = false; }

        @Override
        public void onPageFinished(WebView view, String url) {
            offline.setVisibility(failed ? View.VISIBLE : View.GONE);
            if (onSite(Uri.parse(url))) view.evaluateJavascript(BRIDGE, null);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            failed = true;
            offline.setVisibility(View.VISIBLE);
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            ((ViewGroup) view.getParent()).removeView(view);
            view.destroy();
            openWeb(null);
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public void onProgressChanged(WebView view, int percent) {
            progress.setProgress(percent);
            progress.setVisibility(percent < 100 ? View.VISIBLE : View.GONE);
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (picking != null) picking.onReceiveValue(null);
            picking = callback;
            // createIntent() keeps only the first accepted type, which would hide PDF and PNG receipts.
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            String[] types = params.getAcceptTypes();
            if (types != null && types.length > 0 && !types[0].isEmpty()) i.putExtra(Intent.EXTRA_MIME_TYPES, types);
            try {
                startActivityForResult(i, PICK_FILE);
            } catch (ActivityNotFoundException e) {
                picking = null;
                toast(getString(R.string.no_picker));
                return false;
            }
            return true;
        }
    }

    /** Called from the page on another thread. */
    private class Bridge {
        @JavascriptInterface
        public void print() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    String name = web.getTitle() == null ? getString(R.string.app_name) : web.getTitle();
                    ((PrintManager) getSystemService(Context.PRINT_SERVICE)).print(name, web.createPrintDocumentAdapter(name), new PrintAttributes.Builder().build());
                }
            });
        }

        @JavascriptInterface
        public void copy(final String text) {
            runOnUiThread(new Runnable() {
                @Override public void run() { ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("", text)); }
            });
        }
    }
}
