package com.eudson.jarvis;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import java.util.Locale;

/** Écoute le mot de réveil en arrière-plan (même écran éteint) et ouvre l'interface de Jarvis par-dessus l'écran verrouillé. */
public class WakeService extends Service {

    static final String CH_LISTEN = "jarvis_ecoute";
    static final String CH_CALL = "jarvis_appel";
    static final String ACT_STOP = "com.eudson.jarvis.WAKE_STOP";
    static final String ACT_RESUME = "com.eudson.jarvis.WAKE_RESUME";
    static final String ACT_PAUSE = "com.eudson.jarvis.WAKE_PAUSE";
    static final String ACT_HOLD = "com.eudson.jarvis.WAKE_HOLD";
    static final float THRESHOLD = 0.50f;      // plus haut = moins de faux départs (0.35 se déclenchait tout seul)
    static final float SURE = 0.85f;           // un score aussi haut suffit tout de suite

    static volatile boolean running = false;
    /** L'appli est ouverte à l'écran : le mot de réveil se tait, pour que le micro du clavier (dictée Google) et celui de l'appli marchent. */
    static volatile boolean appOpen = false;

    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile boolean loop = false;
    private volatile boolean paused = false;
    private Thread th;
    private AudioRecord ar;
    private WakeEngine eng;
    private long lastTrigger = 0;
    private long lastNotif = 0;
    private float shownScore = 0f;
    private int hits = 0;                       // nombre de morceaux d'affilée au-dessus du seuil
    private final Runnable unpause = () -> paused = appOpen;   // réécoute automatique si personne ne nous rend la main

    static void resume(Context c) {
        if (!running) return;
        try { c.startService(new Intent(c, WakeService.class).setAction(ACT_RESUME)); } catch (Exception e) { }
    }

    /** L'appli passe au premier plan (hold) ou à l'arrière-plan (release) : le mot de réveil se tait ou reprend. */
    static void appVisible(Context c, boolean open) {
        appOpen = open;
        if (!running) return;
        try { c.startService(new Intent(c, WakeService.class).setAction(open ? ACT_HOLD : ACT_RESUME)); } catch (Exception e) { }
    }

    /** Le micro de l'appli (bouton micro) en a besoin : on lui laisse la place. */
    static void pause(Context c) {
        if (!running) return;
        try { c.startService(new Intent(c, WakeService.class).setAction(ACT_PAUSE)); } catch (Exception e) { }
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        String a = i == null ? null : i.getAction();
        if (ACT_STOP.equals(a)) {
            getSharedPreferences("jarvis", MODE_PRIVATE).edit().putBoolean("wake", false).apply();
            stopLoop();
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }
        if (ACT_RESUME.equals(a)) {
            main.removeCallbacks(unpause);
            if (eng != null) eng.reset();
            hits = 0;
            paused = appOpen;                           // appli ouverte : on ne reprend pas le micro
            return START_STICKY;
        }
        if (ACT_HOLD.equals(a)) {
            main.removeCallbacks(unpause);
            paused = true;                              // la boucle rend le micro tout de suite
            return START_STICKY;
        }
        if (ACT_PAUSE.equals(a)) {
            paused = true;                              // la boucle rend le micro tout de suite
            main.removeCallbacks(unpause);
            main.postDelayed(unpause, 45000);           // sécurité
            return START_STICKY;
        }
        try {
            startFg();
        } catch (Exception e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        paused = appOpen;
        if (!loop) startLoop();
        return START_STICKY;
    }

    private Notification listenNotif(String text) {
        PendingIntent open = PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getService(this, 2, new Intent(this, WakeService.class).setAction(ACT_STOP), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, CH_LISTEN)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("Jarvis écoute")
            .setContentText(text)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(open)
            .addAction(new Notification.Action.Builder(0, "Arrêter", stop).build())
            .build();
    }

    private void startFg() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CH_LISTEN, "Jarvis écoute", NotificationManager.IMPORTANCE_LOW));
        startForeground(1, listenNotif("Dis le mot de réveil"), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        running = true;
    }

    /** Montre le score dans la notification pour qu'on puisse régler la sensibilité avec des chiffres. */
    private void showScore(float score) {
        long now = System.currentTimeMillis();
        if (now - lastNotif < 600) return;
        if (score < 0.10f && shownScore < 0.10f) return;
        lastNotif = now;
        shownScore = score;
        try {
            getSystemService(NotificationManager.class).notify(1,
                listenNotif(String.format(Locale.US, "Mot de réveil · score %.2f / %.2f", score, THRESHOLD)));
        } catch (Exception e) { }
    }

    private void startLoop() {
        loop = true;
        th = new Thread(this::run, "jarvis-wake");
        th.start();
    }

    private void stopLoop() {
        loop = false;
        running = false;
        if (th != null) th.interrupt();
    }

    /** Monte le volume quand la voix est faible (micro de téléphone, voix à distance). */
    private static void boost(short[] b) {
        double sum = 0;
        for (short v : b) sum += (double) v * v;
        double rms = Math.sqrt(sum / b.length);
        if (rms < 350 || rms > 2500) return;        // bruit de fond ou silence : on ne gonfle pas ; déjà fort : rien à faire
        double g = Math.min(2.5, 2500.0 / rms);
        for (int i = 0; i < b.length; i++) {
            int v = (int) (b[i] * g);
            b[i] = (short) Math.max(-32768, Math.min(32767, v));
        }
    }

    private void run() {
        try {
            if (eng == null) eng = new WakeEngine(this);
        } catch (Throwable e) {
            running = false;
            stopSelf();
            return;
        }
        short[] buf = new short[WakeEngine.CHUNK];
        long ignoreUntil = System.currentTimeMillis() + 2500;
        while (loop) {
            try {
                if (paused) { release(); Thread.sleep(300); continue; }
                if (ar == null && !open()) { Thread.sleep(2000); continue; }
                int n = 0;
                while (n < buf.length && loop && !paused) {
                    int r = ar.read(buf, n, buf.length - n);
                    if (r <= 0) { Thread.sleep(40); break; }
                    n += r;
                }
                if (n < buf.length) continue;
                boost(buf);
                float score = eng.feed(buf);
                showScore(score);
                long now = System.currentTimeMillis();
                hits = score >= THRESHOLD ? hits + 1 : 0;
                // il faut 2 morceaux d'affilée au-dessus du seuil (ou un score très sûr) : un bruit isolé ne déclenche plus rien
                if ((hits >= 2 || score >= SURE) && now > ignoreUntil && now - lastTrigger > 6000) {
                    lastTrigger = now;
                    hits = 0;
                    trigger();
                }
            } catch (InterruptedException e) {
                break;
            } catch (Throwable e) {
                try { Thread.sleep(500); } catch (InterruptedException x) { break; }
            }
        }
        release();
        if (eng != null) { eng.close(); eng = null; }
    }

    private boolean open() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return false;
        try {
            int min = AudioRecord.getMinBufferSize(16000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            ar = new AudioRecord(MediaRecorder.AudioSource.MIC, 16000, AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT, Math.max(min, WakeEngine.CHUNK * 2 * 6));
            if (ar.getState() != AudioRecord.STATE_INITIALIZED) { ar.release(); ar = null; return false; }
            ar.startRecording();
            return true;
        } catch (Exception e) {
            ar = null;
            return false;
        }
    }

    private void release() {
        if (ar != null) {
            try { ar.stop(); } catch (Exception e) { }
            try { ar.release(); } catch (Exception e) { }
            ar = null;
        }
    }

    /** Mot de réveil entendu : on libère le micro, on allume l'écran et on ouvre l'interface par-dessus l'écran verrouillé. */
    private void trigger() {
        paused = true;
        if (eng != null) eng.reset();
        hits = 0;
        main.removeCallbacks(unpause);
        main.postDelayed(unpause, 90000);   // sécurité : on réécoute au bout d'1 min 30 quoi qu'il arrive
        main.post(() -> {
            try {
                PowerManager pm = getSystemService(PowerManager.class);
                PowerManager.WakeLock wl = pm.newWakeLock(
                    PowerManager.FULL_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP | PowerManager.ON_AFTER_RELEASE, "jarvis:appel");
                wl.acquire(8000);
            } catch (Exception e) { }
            Intent i = new Intent(this, AssistActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            try {
                NotificationManager nm = getSystemService(NotificationManager.class);
                nm.createNotificationChannel(new NotificationChannel(CH_CALL, "Appel de Jarvis", NotificationManager.IMPORTANCE_HIGH));
                PendingIntent pi = PendingIntent.getActivity(this, 7, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                Notification n = new Notification.Builder(this, CH_CALL)
                    .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                    .setContentTitle("Jarvis")
                    .setContentText("Je t'écoute…")
                    .setCategory(Notification.CATEGORY_ALARM)
                    .setFullScreenIntent(pi, true)
                    .setContentIntent(pi)
                    .setAutoCancel(true)
                    .setTimeoutAfter(8000)
                    .build();
                nm.notify(2, n);
            } catch (Exception e) { }
            try { startActivity(i); } catch (Exception e) { }
        });
    }

    @Override
    public void onDestroy() {
        stopLoop();
        super.onDestroy();
    }
    }
