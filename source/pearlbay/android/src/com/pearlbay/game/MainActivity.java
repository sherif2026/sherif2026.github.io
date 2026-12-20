package com.pearlbay.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Pearl Bay - native shell.
 *
 * The whole game is the HTML5 bundle in assets/. This class only hosts it,
 * keeps it fullscreen, and exposes the ad bridge that ads.js talks to.
 *
 * AD WIRING (deliberately stubbed): the two networks' SDKs are not bundled yet.
 * Each method below is the single place a real SDK call goes. Until they are
 * filled in, every method logs and calls back a "no ad" result, and the game
 * carries on: nothing in the loop depends on an ad arriving.
 */
public class MainActivity extends Activity {

    private static final String TAG = "PearlBay";
    private WebView web;
    // flipped to true only when an ad network is actually compiled in and initialised.
    // Everything downstream (rewarded button, interstitial pacing) keys off this.
    private static final boolean sdkReady = false;

    private void js(final String code) {
        web.post(new Runnable() {
            public void run() { web.evaluateJavascript(code, null); }
        });
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemUi();

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setBackgroundColor(0xFF071F2C);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.d(TAG, m.message() + " @" + m.lineNumber());
                return true;
            }
        });
        // ONE bridge object, registered under every name the WebView games in this
        // portfolio look for. The village page asks for AndroidInterface / Android /
        // CeliaShell; Pearl Bay asks for NativeAds. Registering a single object under
        // all of them is what makes the two halves meet - the page has always been
        // ready, it was calling a name the shell never published.
        AdsBridge bridge = new AdsBridge();
        web.addJavascriptInterface(bridge, "NativeAds");
        web.addJavascriptInterface(bridge, "AndroidInterface");
        web.addJavascriptInterface(bridge, "Android");
        web.addJavascriptInterface(bridge, "CeliaShell");
        web.addJavascriptInterface(bridge, "AdsBridge");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    private void hideSystemUi() {
        View d = getWindow().getDecorView();
        d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) hideSystemUi();
    }

    @Override
    public void onBackPressed() {
        // one screen, no navigation history: back leaves the game
        super.onBackPressed();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        hideSystemUi();
    }

    /** The one place ad calls live. Replace the bodies with the real SDK calls. */
    class AdsBridge {

        @JavascriptInterface
        public void showInterstitial(String unitId) {
            Log.i(TAG, "interstitial requested: " + unitId);
            if (!sdkReady) return;
            // TODO(ads): UnityAds.showInterstitial() / HuaweiInterstitialAd.show()
            // on close: js("window.onInterstitialClosed && window.onInterstitialClosed()");
        }

        @JavascriptInterface
        public void showRewarded(String unitId) {
            Log.i(TAG, "rewarded requested: " + unitId);
            if (!sdkReady) {
                // no network configured: answer on every callback name the pages use,
                // so no game ever waits for a reward that is not coming
                js("window.ADS && window.ADS.reward(false)");
                js("window.onRewardedAdFailed && window.onRewardedAdFailed()");
                return;
            }
            // TODO(ads): UnityAds.showRewarded(placement) / HuaweiRewardedAd.show()
            // on the SDK reward callback:  js("window.onRewardedAdCompleted && window.onRewardedAdCompleted()");
            // on dismiss without reward:   js("window.onRewardedAdFailed && window.onRewardedAdFailed()");
        }

        // the page asks this before it draws a rewarded button; false until a real
        // network is configured, so we never show a button that cannot pay out
        @JavascriptInterface
        public boolean hasRewardedAd() {
            return sdkReady;
        }

        @JavascriptInterface
        public void showBanner(String unitId) {
            Log.i(TAG, "banner show: " + unitId);
        }

        @JavascriptInterface
        public void hideBanner() {
            Log.i(TAG, "banner hide");
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            try {
                android.os.Vibrator v = (android.os.Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (v != null) v.vibrate(ms);
            } catch (Throwable ignored) { }
        }

        @JavascriptInterface
        public String platform() {
            return "android-" + Build.VERSION.SDK_INT;
        }
    }
}
