package com.eudson.jarvis;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtSession;
import android.content.Context;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;

/**
 * Détecte « Hey Jarvis » sur le téléphone, sans internet (modèle openWakeWord).
 * On lui donne l'audio par morceaux de 1280 échantillons (80 ms, 16 kHz) et il rend un score entre 0 et 1.
 */
public class WakeEngine {
    static final int CHUNK = 1280;          // 80 ms d'audio
    static final int WIN = CHUNK + 480;     // + un peu d'audio précédent pour le spectrogramme

    private final OrtEnvironment env;
    private final OrtSession mel, emb, ww;
    private final String melIn, embIn, wwIn;
    private final float[] raw = new float[WIN];
    private final ArrayList<float[]> melRows = new ArrayList<>();
    private final ArrayList<float[]> embRows = new ArrayList<>();

    WakeEngine(Context c) throws Exception {
        env = OrtEnvironment.getEnvironment();
        OrtSession.SessionOptions o = new OrtSession.SessionOptions();
        o.setIntraOpNumThreads(1);
        mel = env.createSession(asset(c, "melspectrogram.onnx"), o);
        emb = env.createSession(asset(c, "embedding_model.onnx"), o);
        ww = env.createSession(asset(c, "hey_jarvis_v0.1.onnx"), o);
        melIn = mel.getInputNames().iterator().next();
        embIn = emb.getInputNames().iterator().next();
        wwIn = ww.getInputNames().iterator().next();
    }

    private static byte[] asset(Context c, String name) throws Exception {
        try (InputStream in = c.getAssets().open(name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            int r;
            while ((r = in.read(buf)) > 0) out.write(buf, 0, r);
            return out.toByteArray();
        }
    }

    private static void flat(Object o, ArrayList<Float> out) {
        if (o instanceof float[]) {
            for (float f : (float[]) o) out.add(f);
        } else if (o instanceof Object[]) {
            for (Object x : (Object[]) o) flat(x, out);
        }
    }

    private float[] run(OrtSession s, String name, Object input) throws Exception {
        try (OnnxTensor t = OnnxTensor.createTensor(env, input);
             OrtSession.Result r = s.run(Collections.singletonMap(name, t))) {
            ArrayList<Float> l = new ArrayList<>();
            flat(r.get(0).getValue(), l);
            float[] a = new float[l.size()];
            for (int i = 0; i < a.length; i++) a[i] = l.get(i);
            return a;
        }
    }

    /** Efface la mémoire audio (après une détection, pour ne pas se déclencher deux fois). */
    void reset() {
        java.util.Arrays.fill(raw, 0f);
        melRows.clear();
        embRows.clear();
    }

    /** pcm : 1280 échantillons 16 bits. Rend le score « Hey Jarvis » (0 à 1). */
    float feed(short[] pcm) throws Exception {
        System.arraycopy(raw, CHUNK, raw, 0, WIN - CHUNK);
        for (int i = 0; i < CHUNK; i++) raw[WIN - CHUNK + i] = pcm[i];

        // 1. spectrogramme (8 images par morceau)
        float[] mm = run(mel, melIn, new float[][]{raw.clone()});
        for (int i = 0; i + 32 <= mm.length; i += 32) {
            float[] row = new float[32];
            for (int j = 0; j < 32; j++) row[j] = mm[i + j] / 10f + 2f;
            melRows.add(row);
        }
        if (melRows.size() > 200) melRows.subList(0, melRows.size() - 200).clear();
        if (melRows.size() < 76) return 0f;

        // 2. empreinte de la parole (96 nombres) sur les 76 dernières images
        float[][][][] x = new float[1][76][32][1];
        int start = melRows.size() - 76;
        for (int r = 0; r < 76; r++) {
            float[] row = melRows.get(start + r);
            for (int c = 0; c < 32; c++) x[0][r][c][0] = row[c];
        }
        float[] e = run(emb, embIn, x);
        if (e.length < 96) return 0f;
        embRows.add(java.util.Arrays.copyOf(e, 96));
        if (embRows.size() > 32) embRows.subList(0, embRows.size() - 32).clear();
        if (embRows.size() < 16) return 0f;

        // 3. « est-ce Hey Jarvis ? » sur les 16 dernières empreintes
        float[][][] w = new float[1][16][96];
        int s = embRows.size() - 16;
        for (int r = 0; r < 16; r++) w[0][r] = embRows.get(s + r);
        float[] sc = run(ww, wwIn, w);
        return sc.length > 0 ? sc[0] : 0f;
    }

    void close() {
        try { mel.close(); emb.close(); ww.close(); } catch (Exception e) { }
    }
          }
