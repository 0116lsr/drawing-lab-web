package com.drawinglab.practice.preview;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Stage the image in app cache while the system's save dialog is open. */
final class PngExport {
    private static final byte[] SIGNATURE = {(byte)137,80,78,71,13,10,26,10};
    private final PracticeActivity activity;
    private final int requestCode;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private File pending;
    private boolean preparing;

    PngExport(PracticeActivity activity, int requestCode, Bundle state) {
        this.activity = activity;
        this.requestCode = requestCode;
        String name = state == null ? null : state.getString("pendingPng");
        if (name != null && name.matches("practice-[0-9A-Za-z-]+\\.png")) pending = new File(activity.getCacheDir(),name);
    }

    void chooseDestination(String base64) {
        if (preparing || pending != null || base64 == null) return;
        preparing = true;
        io.execute(() -> {
            File temp = null;
            try {
                byte[] bytes = Base64.decode(base64,Base64.DEFAULT);
                if (bytes.length < SIGNATURE.length || !Arrays.equals(Arrays.copyOf(bytes,SIGNATURE.length),SIGNATURE)) {
                    throw new IOException("Invalid PNG");
                }
                temp = File.createTempFile("practice-", ".png", activity.getCacheDir());
                Files.write(temp.toPath(),bytes);
                File ready = temp;
                activity.runOnUiThread(() -> openPicker(ready));
            } catch (IOException | IllegalArgumentException e) {
                if (temp != null) temp.delete();
                activity.runOnUiThread(() -> { preparing = false; activity.notifyUser("PNG를 준비할 수 없어요. 다시 시도해 주세요."); });
            }
        });
    }

    private void openPicker(File ready) {
        preparing = false;
        if (activity.isFinishing() || activity.isDestroyed()) { ready.delete(); return; }
        pending = ready;
        Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("image/png").putExtra(Intent.EXTRA_TITLE,"drawing-practice.png");
        try { activity.startActivityForResult(save,requestCode); }
        catch (ActivityNotFoundException e) { finish(null); activity.notifyUser("저장할 파일 앱을 찾을 수 없어요."); }
    }

    void finish(Uri target) {
        File source = pending;
        pending = null;
        if (source == null) return;
        if (target == null) { source.delete(); return; }
        io.execute(() -> {
            try (OutputStream out = activity.getContentResolver().openOutputStream(target,"wt")) {
                if (out == null) throw new IOException("No output stream");
                Files.copy(source.toPath(),out);
            } catch (IOException | SecurityException e) {
                activity.runOnUiThread(() -> activity.notifyUser("PNG 저장에 실패했어요. 위치를 다시 선택해 주세요."));
                return;
            } finally { source.delete(); }
            activity.runOnUiThread(() -> activity.notifyUser("PNG를 저장했어요."));
        });
    }
    void saveState(Bundle state) { if (pending != null) state.putString("pendingPng",pending.getName()); }
    void close() { io.shutdown(); }
}
