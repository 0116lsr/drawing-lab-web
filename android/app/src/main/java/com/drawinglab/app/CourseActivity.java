package com.drawinglab.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.util.Collections;

public final class CourseActivity extends Activity {
    private static final String HOST = WebViewAssetLoader.DEFAULT_DOMAIN;
    private static final String ORIGIN = "https://" + HOST;
    private static final int OPEN_PHOTO = 1, SAVE_PNG = 2;
    private WebView studio;
    private ValueCallback<Uri[]> imageSelection;
    private File pendingPng;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null && state.containsKey("png"))
            pendingPng = new File(getCacheDir(), state.getString("png"));
        studio = new WebView(this);
        setContentView(studio);
        studio.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        studio.getSettings().setJavaScriptEnabled(true);
        studio.getSettings().setDomStorageEnabled(true);
        studio.getSettings().setAllowFileAccess(false);
        studio.getSettings().setAllowContentAccess(false);
        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        studio.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                return assets.shouldInterceptRequest(req.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (!req.isForMainFrame()) return true;
                if ("https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority())) {
                    if ("/assets/native-studio".equals(uri.getPath())) {
                        startActivity(new Intent(CourseActivity.this, MainActivity.class));
                        return true;
                    }
                    return !uri.getPath().startsWith("/assets/");
                }
                if ("https".equals(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (ActivityNotFoundException e) { toast("링크를 열 브라우저가 없어요."); }
                }
                return true;
            }
        });
        studio.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                       FileChooserParams params) {
                if (imageSelection != null) imageSelection.onReceiveValue(null);
                imageSelection = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("image/*");
                try { startActivityForResult(pick, OPEN_PHOTO); }
                catch (ActivityNotFoundException e) {
                    imageSelection.onReceiveValue(null); imageSelection = null;
                    toast("이미지를 선택할 수 없어요.");
                }
                return true;
            }
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(studio, "DrawingPng", Collections.singleton(ORIGIN),
                    (view, message, origin, mainFrame, reply) -> {
                        if (mainFrame && message.getData() != null) savePng(message.getData());
                    });
        }
        if (state == null || studio.restoreState(state) == null)
            studio.loadUrl(ORIGIN + "/assets/index.html");
    }

    private void savePng(String encoded) {
        if (pendingPng != null) return;
        try {
            pendingPng = File.createTempFile("drawing-", ".png", getCacheDir());
            Files.write(pendingPng.toPath(), Base64.decode(encoded, Base64.DEFAULT));
            Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/png").putExtra(Intent.EXTRA_TITLE, "drawing-lab.png");
            startActivityForResult(save, SAVE_PNG);
        } catch (IOException | IllegalArgumentException | ActivityNotFoundException e) {
            clearPng(); toast("그림 파일을 준비할 수 없어요.");
        }
    }
    private void clearPng() {
        if (pendingPng != null) pendingPng.delete();
        pendingPng = null;
    }
    private void toast(String text) { Toast.makeText(this,text,Toast.LENGTH_SHORT).show(); }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == OPEN_PHOTO && imageSelection != null) {
            imageSelection.onReceiveValue(uri == null ? null : new Uri[]{uri}); imageSelection = null;
        } else if (request == SAVE_PNG && pendingPng != null) {
            if (uri != null) {
                try (OutputStream output = getContentResolver().openOutputStream(uri)) {
                    if (output == null) throw new IOException();
                    Files.copy(pendingPng.toPath(), output);
                    toast("그림을 저장했어요.");
                } catch (IOException | SecurityException e) { toast("그림을 저장할 수 없어요."); }
            }
            clearPng();
        }
    }
    @Override public void onBackPressed() {
        if (studio.canGoBack()) studio.goBack(); else super.onBackPressed();
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state); studio.saveState(state);
        if (pendingPng != null) state.putString("png", pendingPng.getName());
    }
}
