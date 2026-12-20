package com.pearlbay.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.Toast;

/**
 * Celia Games: one WebView playing the HTML5 games that ship inside the APK, with Unity Ads
 * (rewarded, interstitial, banner) around them. The games never wait on an ad: with no
 * connection every ad path fails quietly and play carries on.
 */
public class MainActivity extends Activity {

    private WebViewAssetLoader assetLoader;

    private static final String START_URL = "https://appassets.androidplatform.net/assets/index.html";

    /** Closes the game player if it is open; returns "closed" or "none". */
    private static final String BACK_JS =
            "(function(){try{"
            + "if(typeof window.backToHero==='function'){"
            + "var m=document.getElementById('map');"
            + "var onMap=m&&m.offsetParent!==null;"
            + "if(onMap){window.backToHero();return 'hero';}"
            + "return 'exit';}"
            + "}catch(e){}return 'exit';})()";

    /** Runs the page's own reward hook. It exists only after a rewarded ad completed. */
    private static final String GRANT_JS =
            "(function(){try{if(typeof window.onRewardedAdCompleted==='function'){"
            + "window.onRewardedAdCompleted();}}catch(e){}})();";

    private WebView web;
    private FrameLayout root;
    private FrameLayout bannerBox;
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;
    private AdManager ads;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,
                WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);

        bannerBox = new FrameLayout(this);
        bannerBox.setBackgroundColor(Color.BLACK);
        bannerBox.setVisibility(View.GONE);

        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setBackgroundColor(Color.BLACK);
        column.addView(web, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        column.addView(bannerBox, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        root.addView(column, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setBlockNetworkLoads(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);

        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        Bridge bridge = new Bridge();
        web.addJavascriptInterface(bridge, "Android");
        web.addJavascriptInterface(bridge, "AndroidInterface");
        web.addJavascriptInterface(bridge, "CeliaShell");
        // kept for pages built against the older shell name
        web.addJavascriptInterface(bridge, "NativeAds");
        web.addJavascriptInterface(bridge, "AdsBridge");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUrl(request.getUrl());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUrl(Uri.parse(url));
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                hideSystemUi();
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                customView = view;
                customViewCallback = callback;
                root.addView(customView, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                web.setVisibility(View.GONE);
                hideSystemUi();
            }

            @Override
            public void onHideCustomView() {
                if (customView == null) {
                    return;
                }
                root.removeView(customView);
                customView = null;
                web.setVisibility(View.VISIBLE);
                if (customViewCallback != null) {
                    customViewCallback.onCustomViewHidden();
                    customViewCallback = null;
                }
                hideSystemUi();
            }
        });

        ads = AdManager.get(this, bannerBox);
        AdConsent.ensure(this, new Runnable() {
            @Override public void run() {
                if (ads != null) ads.onConsentResolved();
            }
        });
        web.loadUrl(START_URL);
        if (ads.hasPetalQaRoute()) {
            final boolean ar = java.util.Locale.getDefault().getLanguage().equals("ar");
            new AlertDialog.Builder(this)
                .setTitle(ar ? "اختبار إعلانات Petal" : "Petal test ads")
                .setMessage(ar ? "نسخة اختبار فقط. يُطلب إعلان Unity أولاً ولا يجد ما يعرضه، فيظهر إعلان Petal التجريبي. لا تضغط على محتوى الإعلان." : "Test build only. Unity is asked first and has nothing live to serve, so Petal's test unit fills. Do not tap the ad creative.")
                .setNegativeButton(ar ? "بدون إعلانات" : "No ads", (d, which) -> {})
                .setPositiveButton(ar ? "تشغيل الاختبار" : "Run test", (d, which) -> ads.approveQaAdSession())
                .show();
        }
    }

    /** JS -> native: reward requests and library/game transitions. */
    private class Bridge {
        @JavascriptInterface
        public void showRewardedAd() {
            requestRewarded();
        }

        @JavascriptInterface
        public void showAd(String type) {
            if ("REWARDED_VIDEO".equals(type)) requestRewarded();
            else if ("INTERSTITIAL".equals(type)) onGameClose();
        }

        @JavascriptInterface
        public boolean isOnline() {
            return ads != null && ads.canOfferAds();
        }

        @JavascriptInterface
        public void shareGame() {
            runOnUiThread(() -> {
                Intent share = new Intent(Intent.ACTION_SEND);
                share.setType("text/plain");
                share.putExtra(Intent.EXTRA_TEXT, getString(R.string.app_name));
                startActivity(Intent.createChooser(share, null));
            });
        }

        @JavascriptInterface
        public void onGameOpen() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (ads != null) {
                        ads.onGameOpened();
                    }
                }
            });
        }

        @JavascriptInterface
        public void onGameClose() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (ads != null) {
                        ads.onGameClosed();
                    }
                }
            });
        }
    }

    private void requestRewarded() {
        final AdManager manager = ads;
        if (manager == null) {
            // nothing to ask: answer the page so it never waits for a reward
            if (web != null) web.evaluateJavascript("window.onRewardedAdFailed && window.onRewardedAdFailed()", null);
            return;
        }
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                manager.showRewarded(new Runnable() {
                    @Override
                    public void run() {
                        if (web != null) {
                            web.evaluateJavascript(GRANT_JS, null);
                        }
                    }
                }, new Runnable() {
                    @Override
                    public void run() {
                        if (web != null) web.evaluateJavascript("window.onRewardedAdFailed && window.onRewardedAdFailed()", null);
                        if (manager.isOnline()) manager.toastNoAd();
                    }
                });
            }
        });
    }

    /** In-app pages stay in the WebView; anything else opens in the device browser. */
    private boolean handleUrl(Uri uri) {
        if (uri == null) {
            return false;
        }
        String scheme = uri.getScheme() == null ? "" : uri.getScheme();
        String host = uri.getHost() == null ? "" : uri.getHost();
        if (START_URL.equals(uri.toString())) return false;
        if ("appassets.androidplatform.net".equals(host)) return false;
        if ("tiles.openfreemap.org".equals(host)) return false;
        if (scheme.equals("tel") || scheme.equals("mailto") || scheme.equals("sms")) {
            try {
                startActivity(new Intent(Intent.ACTION_DIAL, uri));
            } catch (ActivityNotFoundException e) {
                Toast.makeText(this, R.string.no_browser, Toast.LENGTH_SHORT).show();
            }
            return true;
        }
        if (!scheme.equals("https") && !scheme.equals("http")) return true;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.no_browser, Toast.LENGTH_SHORT).show();
        }
        return true;
    }

    private void hideSystemUi() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemUi();
        }
    }

    @Override
    public void onBackPressed() {
        if (customView != null) {
            root.removeView(customView);
            customView = null;
            web.setVisibility(View.VISIBLE);
            if (customViewCallback != null) {
                customViewCallback.onCustomViewHidden();
                customViewCallback = null;
            }
            return;
        }
        if (web == null) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript(BACK_JS, new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                if (value != null && value.contains("hero")) {
                    return;
                }
                String url = web.getUrl();
                if (url != null && !url.endsWith("index.html") && web.canGoBack()) {
                    web.goBack();
                } else {
                    finish();
                }
            }
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (ads != null) ads.pause();
        if (web != null) {
            web.onPause();
            web.pauseTimers();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (ads != null) ads.resume();
        if (web != null) {
            web.resumeTimers();
            web.onResume();
        }
    }

    @Override
    protected void onDestroy() {
        if (ads != null) ads.destroy();
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
