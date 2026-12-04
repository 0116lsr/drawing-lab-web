package com.drawinglab.practice.preview;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;

public final class PracticeActivity extends Activity {
    private static final String HOST = WebViewAssetLoader.DEFAULT_DOMAIN;
    private static final String ORIGIN = "https://" + HOST;
    private static final String HOME = ORIGIN + "/assets/index.html";
    private static final int OPEN_PHOTO = 1;
    private static final int SAVE_PNG = 2;
    private final int lightBars = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
    private FrameLayout root;
    private WebView web;
    private ValueCallback<Uri[]> photoResult;
    private View fullscreen;
    private WebChromeClient.CustomViewCallback fullscreenCallback;
    private PngExport png;

    @Override @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        web = new WebView(this);
        int paper = Color.rgb(244, 245, 239);
        root.setBackgroundColor(paper);
        web.setBackgroundColor(paper);
        getWindow().setStatusBarColor(paper);
        getWindow().setNavigationBarColor(paper);
        getWindow().getDecorView().setSystemUiVisibility(lightBars);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
        }
        root.addView(web);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        WebViewAssetLoader.AssetsPathHandler files = new WebViewAssetLoader.AssetsPathHandler(this);
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", path -> files.handle("practice/" + (path.isEmpty() ? "index.html" : path)))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (isWorkshop(uri)) {
                    if (request.isForMainFrame() && "/assets/native-studio".equals(uri.getPath())) {
                        startActivity(new Intent(PracticeActivity.this, com.drawinglab.app.MainActivity.class));
                        return true;
                    }
                    return false;
                }
                if (request.isForMainFrame() && request.hasGesture() && "https".equals(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (ActivityNotFoundException ex) { notifyUser("링크를 열 브라우저를 찾을 수 없어요."); }
                }
                return true;
            }
        });

        png = new PngExport(this, SAVE_PNG, state);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "DrawingPracticeExport", Collections.singleton(ORIGIN),
                    (view, message, origin, mainFrame, reply) -> {
                        if (mainFrame && ORIGIN.equals(origin.toString())
                                && message.getType() == androidx.webkit.WebMessageCompat.TYPE_STRING) {
                            png.chooseDestination(message.getData());
                        }
                    });
        }
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (photoResult != null) photoResult.onReceiveValue(null);
                photoResult = callback;
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
                try { startActivityForResult(picker, OPEN_PHOTO); }
                catch (ActivityNotFoundException ex) {
                    photoResult = null;
                    callback.onReceiveValue(null);
                    notifyUser("사진을 열 파일 앱을 찾을 수 없어요.");
                }
                return true;
            }
            @Override public void onShowCustomView(View view, CustomViewCallback callback) {
                if (fullscreen != null) { callback.onCustomViewHidden(); return; }
                fullscreen = view;
                fullscreenCallback = callback;
                root.addView(view);
                getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
            }
            @Override public void onHideCustomView() { exitFullscreen(); }
        });

        String previous = state == null ? null : state.getString("workshopUrl");
        web.loadUrl(previous != null && isWorkshop(Uri.parse(previous)) ? previous : HOME);
    }

    private static boolean isWorkshop(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost())
                && uri.getPort() == -1 && uri.getPath() != null && uri.getPath().startsWith("/assets/");
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == OPEN_PHOTO && photoResult != null) {
            ValueCallback<Uri[]> callback = photoResult;
            photoResult = null;
            callback.onReceiveValue(uri == null ? null : new Uri[]{uri});
        } else if (request == SAVE_PNG) png.finish(uri);
    }

    private void exitFullscreen() {
        if (fullscreen == null) return;
        root.removeView(fullscreen);
        fullscreen = null;
        getWindow().getDecorView().setSystemUiVisibility(lightBars);
        WebChromeClient.CustomViewCallback callback = fullscreenCallback;
        fullscreenCallback = null;
        callback.onCustomViewHidden();
    }

    @Override public void onBackPressed() { handleBack(); }

    private void handleBack() {
        if (fullscreen != null) { exitFullscreen(); return; }
        // Dismiss the open workshop surface before leaving the drawing.
        web.evaluateJavascript("(() => {"
                + "const d=document.activeElement?.closest('dialog[open]') || document.querySelector('dialog[open]');"
                + "if(d){d.close();return true;}"
                + "if(document.body.classList.contains('focus')){document.getElementById('focus').click();return true;}"
                + "if(document.body.classList.contains('phoneLayout')){"
                + "const b=document.querySelector('.panelTools button[aria-expanded=true]');if(b){b.click();return true;}}"
                + "return false;})()", handled -> { if (!"true".equals(handled)) finish(); });
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString("workshopUrl", web.getUrl());
        png.saveState(state);
    }
    @Override protected void onDestroy() {
        if (photoResult != null) { photoResult.onReceiveValue(null); photoResult = null; }
        png.close();
        root.removeAllViews();
        web.destroy();
        super.onDestroy();
    }
    void notifyUser(String message) { Toast.makeText(this, message, Toast.LENGTH_SHORT).show(); }
}
