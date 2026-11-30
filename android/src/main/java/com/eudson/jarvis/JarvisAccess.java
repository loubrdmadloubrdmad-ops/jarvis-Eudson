package com.eudson.jarvis;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.List;

/**
 * Appuie tout seul sur « Envoyer » dans WhatsApp, juste après que Jarvis a écrit un message (voir Ops.whatsapp).
 * Il ne regarde que WhatsApp (accessibility.xml) et ne fait rien tant que Jarvis n'a pas lancé un envoi.
 */
public class JarvisAccess extends AccessibilityService {

    static volatile JarvisAccess inst = null;
    static volatile long armUntil = 0;
    private long lastTry = 0;

    /** Jarvis vient d'ouvrir WhatsApp avec un message : pendant 90 s, on appuie sur Envoyer dès que le bouton apparaît. */
    static void arm() { armUntil = System.currentTimeMillis() + 90000; }

    @Override
    protected void onServiceConnected() { inst = this; }

    @Override
    public boolean onUnbind(Intent i) { inst = null; return super.onUnbind(i); }

    @Override
    public void onDestroy() { inst = null; super.onDestroy(); }

    @Override
    public void onInterrupt() { }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        long now = System.currentTimeMillis();
        if (now > armUntil || now - lastTry < 300) return;
        CharSequence p = e == null ? null : e.getPackageName();
        if (p == null || !p.toString().startsWith("com.whatsapp")) return;
        lastTry = now;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return;
        AccessibilityNodeInfo send = findSend(root);
        if (send == null) return;
        AccessibilityNodeInfo n = send;
        while (n != null && !n.isClickable()) n = n.getParent();
        if (n != null && n.performAction(AccessibilityNodeInfo.ACTION_CLICK)) armUntil = 0;
    }

    private AccessibilityNodeInfo findSend(AccessibilityNodeInfo root) {
        for (String pkg : new String[]{"com.whatsapp", "com.whatsapp.w4b"}) {
            List<AccessibilityNodeInfo> l = root.findAccessibilityNodeInfosByViewId(pkg + ":id/send");
            if (l != null && !l.isEmpty()) return l.get(0);
        }
        return byDescription(root, 0);        // secours : le bouton dont la description est « Envoyer » / « Send »
    }

    private AccessibilityNodeInfo byDescription(AccessibilityNodeInfo n, int depth) {
        if (n == null || depth > 14) return null;
        CharSequence d = n.getContentDescription();
        if (d != null) {
            String s = d.toString().trim().toLowerCase(java.util.Locale.ROOT);
            if (s.equals("envoyer") || s.equals("send") || s.equals("enviar")) return n;
        }
        for (int i = 0; i < n.getChildCount(); i++) {
            AccessibilityNodeInfo r = byDescription(n.getChild(i), depth + 1);
            if (r != null) return r;
        }
        return null;
    }
              }
