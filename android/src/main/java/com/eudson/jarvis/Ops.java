package com.eudson.jarvis;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.ContactsContract;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Les « mains » de Jarvis : ouvrir une appli, trouver un contact, écrire sur WhatsApp, appeler.
 * Le site les appelle avec window.JarvisOps (voir public/operer.js).
 */
public class Ops {

    private final Activity a;
    private final Handler ui = new Handler(Looper.getMainLooper());

    Ops(Activity a) { this.a = a; }

    // Mots que les gens disent pour une appli, et les noms qu'elle peut avoir sur le téléphone
    private static final String[][] ALIAS = {
        {"whatsapp", "whats app", "watsap", "whatsap", "wassap"},
        {"camera", "appareil photo", "photo"},
        {"parametres", "reglages", "settings", "configuration"},
        {"calculatrice", "calculator", "calcul"},
        {"horloge", "clock", "reveil", "alarme"},
        {"galerie", "gallery", "photos"},
        {"telephone", "phone", "appels", "composer"},
        {"messages", "sms"},
        {"play store", "google play", "store"},
        {"youtube", "you tube"},
        {"chrome", "navigateur", "internet"},
        {"maps", "google maps", "carte", "gps"},
        {"facebook", "fb"},
        {"instagram", "insta"},
        {"tiktok", "tik tok"},
        {"gmail", "mail", "e mail", "courrier"},
        {"fichiers", "files", "gestionnaire de fichiers"},
        {"musique", "music"}
    };

    static String norm(String s) {
        if (s == null) return "";
        String n = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return n.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9 ]", " ").replaceAll("\\s+", " ").trim();
    }

    private boolean has(String perm) {
        return a.checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED;
    }

    /** « 37 00 11 22 » ou « +509 37 00 11 22 » -> « 50937001122 » (format international pour WhatsApp). */
    static String intl(String raw) {
        String r = raw == null ? "" : raw.trim();
        boolean plus = r.startsWith("+");
        String d = r.replaceAll("\\D", "");
        if (plus) return d;
        if (d.startsWith("00")) return d.substring(2);
        if (d.length() == 8) return "509" + d;       // numéro haïtien sans l'indicatif
        return d;
    }

    // ---------- État et configuration ----------
    @JavascriptInterface
    public String state() {
        JSONObject o = new JSONObject();
        try {
            o.put("contacts", has(Manifest.permission.READ_CONTACTS));
            o.put("call", has(Manifest.permission.CALL_PHONE));
            o.put("access", JarvisAccess.inst != null);
        } catch (Exception e) { }
        return o.toString();
    }

    /** Demande les autorisations une par une, puis guide vers l'accessibilité (pour appuyer sur « Envoyer » dans WhatsApp). */
    @JavascriptInterface
    public String setup() {
        ui.post(() -> {
            List<String> need = new ArrayList<>();
            if (!has(Manifest.permission.READ_CONTACTS)) need.add(Manifest.permission.READ_CONTACTS);
            if (!has(Manifest.permission.CALL_PHONE)) need.add(Manifest.permission.CALL_PHONE);
            if (!need.isEmpty()) {
                a.requestPermissions(need.toArray(new String[0]), 5);
                waitPerms(40);
            } else {
                accessDialog();
            }
        });
        return "ok";
    }

    private void waitPerms(final int left) {
        ui.postDelayed(() -> {
            if (has(Manifest.permission.READ_CONTACTS) && has(Manifest.permission.CALL_PHONE)) { accessDialog(); return; }
            if (left > 0 && !a.isFinishing()) waitPerms(left - 1);
            else if (has(Manifest.permission.READ_CONTACTS)) accessDialog();
        }, 1500);
    }

    private void accessDialog() {
        if (JarvisAccess.inst != null || a.isFinishing()) return;
        new AlertDialog.Builder(a)
            .setTitle("Dernière étape")
            .setMessage("Pour que Jarvis appuie tout seul sur « Envoyer » dans WhatsApp, active « Jarvis (commandes) » dans l'Accessibilité "
                + "(Applications installées). Il ne regarde que WhatsApp.\n\n"
                + "Si l'interrupteur est grisé : Infos de l'appli → menu ⋮ en haut à droite → « Autoriser les paramètres restreints », puis reviens.")
            .setPositiveButton("Ouvrir l'accessibilité", (d, i) -> {
                try { a.startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)); } catch (Exception e) { }
            })
            .setNegativeButton("Infos de l'appli", (d, i) -> {
                try {
                    a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName())));
                } catch (Exception e) { }
            })
            .setNeutralButton("Plus tard", null)
            .show();
    }

    // ---------- Ouvrir une appli ----------
    @JavascriptInterface
    public String openApp(String query) {
        String q = norm(query);
        while (q.matches("^(l|la|le|les|mon|ma|mes|d|de|du|des|application|appli|app) .*")) q = q.replaceFirst("^\\S+ ", "");
        if (q.isEmpty()) return "";

        List<String> cands = new ArrayList<>();
        cands.add(q);
        for (String[] g : ALIAS) {
            boolean in = false;
            for (String w : g) if (w.equals(q)) in = true;
            if (in) for (String w : g) if (!cands.contains(w)) cands.add(w);
        }

        PackageManager pm = a.getPackageManager();
        Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> apps = pm.queryIntentActivities(main, 0);

        String bestPkg = null, bestLabel = null;
        for (String c : cands) {
            int best = 0;
            for (ResolveInfo ri : apps) {
                String pkg = ri.activityInfo.packageName;
                if (pkg.equals(a.getPackageName())) continue;
                String label = String.valueOf(ri.loadLabel(pm));
                String n = norm(label);
                if (n.isEmpty()) continue;
                int s = 0;
                if (n.equals(c)) s = 100;
                else if (n.startsWith(c + " ") || n.endsWith(" " + c)) s = 80;
                else if (n.startsWith(c)) s = 70;
                else if (c.length() >= 4 && n.contains(c)) s = 60;
                else if (n.length() >= 4 && c.contains(n)) s = 50;
                if (s > 0) s = s * 1000 - n.length();        // à score égal, le nom le plus court
                if (s > best) { best = s; bestPkg = pkg; bestLabel = label; }
            }
            if (best > 0) break;
            bestPkg = null; bestLabel = null;
        }
        if (bestPkg == null) return "";

        final Intent li = pm.getLaunchIntentForPackage(bestPkg);
        if (li == null) return "";
        li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ui.post(() -> { try { a.startActivity(li); } catch (Exception e) { } });
        return bestLabel;
    }

    // ---------- Contacts ----------
    /** Rend un tableau JSON [{"n":"Maman","p":"+50937001122"}] des meilleurs contacts, ou « need:contacts » sans autorisation. */
    @JavascriptInterface
    public String findContact(String query) {
        if (!has(Manifest.permission.READ_CONTACTS)) {
            ui.post(() -> a.requestPermissions(new String[]{Manifest.permission.READ_CONTACTS}, 5));
            return "need:contacts";
        }
        String q = norm(query);
        JSONArray out = new JSONArray();
        if (q.isEmpty()) return out.toString();
        String[] toks = q.split(" ");

        Map<String, String[]> byName = new LinkedHashMap<>();     // nom -> {nom, numéro, mobile}
        Cursor c = null;
        try {
            c = a.getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                new String[]{ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    ContactsContract.CommonDataKinds.Phone.NUMBER,
                    ContactsContract.CommonDataKinds.Phone.TYPE}, null, null, null);
            int best = 0;
            while (c != null && c.moveToNext()) {
                String name = c.getString(0), num = c.getString(1);
                if (name == null || num == null) continue;
                String n = norm(name);
                int s = 0;
                if (n.equals(q)) s = 100;
                else if (n.startsWith(q + " ") || n.endsWith(" " + q)) s = 80;
                else {
                    boolean all = true;
                    String padded = " " + n + " ";
                    for (String t : toks) if (!padded.contains(" " + t + " ")) { all = false; break; }
                    if (all) s = 70;
                    else if (n.contains(q)) s = 50;
                }
                if (s == 0 || s < best) continue;
                if (s > best) { best = s; byName.clear(); }
                String[] old = byName.get(name);
                boolean mobile = c.getInt(2) == ContactsContract.CommonDataKinds.Phone.TYPE_MOBILE;
                if (old == null || (mobile && !"1".equals(old[2]))) byName.put(name, new String[]{name, num, mobile ? "1" : "0"});
            }
        } catch (Exception e) {
            return "[]";
        } finally {
            if (c != null) c.close();
        }
        try {
            int k = 0;
            for (String[] v : byName.values()) {
                if (k++ >= 5) break;
                JSONObject o = new JSONObject();
                o.put("n", v[0]);
                o.put("p", v[1]);
                out.put(o);
            }
        } catch (Exception e) { }
        return out.toString();
    }

    // ---------- WhatsApp ----------
    private boolean installed(String pkg) {
        try { a.getPackageManager().getPackageInfo(pkg, 0); return true; }
        catch (Exception e) { return false; }
    }

    /** Ouvre la discussion avec le message déjà écrit. « ok » = Jarvis appuie tout seul sur Envoyer ; « manual » = il reste à toucher Envoyer. */
    @JavascriptInterface
    public String whatsapp(String number, String text) {
        String n = intl(number);
        if (n.length() < 6) return "nonumber";
        String pkg = installed("com.whatsapp") ? "com.whatsapp" : (installed("com.whatsapp.w4b") ? "com.whatsapp.w4b" : null);
        if (pkg == null) return "nowa";
        final Intent i = new Intent(Intent.ACTION_VIEW,
            Uri.parse("https://api.whatsapp.com/send?phone=" + n + "&text=" + Uri.encode(text == null ? "" : text)));
        i.setPackage(pkg);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        boolean auto = JarvisAccess.inst != null;
        if (auto) JarvisAccess.arm();
        ui.post(() -> { try { a.startActivity(i); } catch (Exception e) { } });
        return auto ? "ok" : "manual";
    }

    // ---------- Appel ----------
    @JavascriptInterface
    public String call(String number) {
        String n = intl(number);
        if (n.length() < 3) return "nonumber";
        final boolean direct = has(Manifest.permission.CALL_PHONE);
        final Intent i = new Intent(direct ? Intent.ACTION_CALL : Intent.ACTION_DIAL, Uri.parse("tel:+" + n));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ui.post(() -> { try { a.startActivity(i); } catch (Exception e) { } });
        return direct ? "ok" : "dial";
    }
          }
