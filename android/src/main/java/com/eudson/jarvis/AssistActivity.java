package com.eudson.jarvis;

import android.graphics.Color;
import android.os.Bundle;
import android.view.WindowManager;

/**
 * L'interface « Hey Jarvis » : s'ouvre par-dessus l'écran verrouillé, allume l'écran, charge assist.html
 * et se ferme toute seule. Le téléphone reste verrouillé derrière.
 */
public class AssistActivity extends MainActivity {

    @Override
    protected void onCreate(Bundle b) {
        setShowWhenLocked(true);
        setTurnScreenOn(true);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        super.onCreate(b);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        getWindow().getDecorView().setBackgroundColor(Color.TRANSPARENT);
        web.setBackgroundColor(Color.TRANSPARENT);
    }

    @Override
    protected String startUrl() { return SITE + "assist.html?native=1"; }

    @Override
    protected boolean isAssist() { return true; }

    @Override
    protected void onNewIntent(android.content.Intent i) {
        super.onNewIntent(i);
        web.loadUrl(startUrl());     // « Hey Jarvis » redit pendant que c'est ouvert : on repart de zéro
    }

    @Override
    public void onBackPressed() { finish(); }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        WakeService.resume(this);    // on rend le micro au service d'écoute
    }
}
