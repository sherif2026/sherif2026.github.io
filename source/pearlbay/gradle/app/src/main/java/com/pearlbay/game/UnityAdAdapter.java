package com.pearlbay.game;

import android.app.Activity;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.Toast;

import com.unity3d.ads.BannerAd;
import com.unity3d.ads.BannerConfiguration;
import com.unity3d.ads.BannerShowListener;
import com.unity3d.ads.BannerSize;
import com.unity3d.ads.IUnityAdsInitializationListener;
import com.unity3d.ads.IUnityAdsLoadListener;
import com.unity3d.ads.IUnityAdsShowListener;
import com.unity3d.ads.LoadListener;
import com.unity3d.ads.UnityAds;
import com.unity3d.ads.UnityAdsError;
import com.unity3d.ads.UnityAdsShowOptions;

/**
 * Unity Ads wrapper for Celia Games.
 *
 * Rules this class enforces:
 *  - The games never depend on ads. Nothing here blocks the WebView, and every failure path
 *    is silent when the device is offline.
 *  - A reward is granted only from onUnityAdsShowComplete(COMPLETED). Skips, no-fill,
 *    errors and timeouts grant nothing.
 *  - TEST_MODE must be false in a published build, or every impression is a test ad.
 */
final class UnityAdAdapter implements AdAdapter {

    /** Android Game ID for this game. */
    private static final String GAME_ID = BuildConfig.UNITY_ANDROID_GAME_ID;

    /** TRUE while building and testing. MUST be false before publishing to the store. */
    public static final boolean TEST_MODE = BuildConfig.UNITY_TEST_ADS;

    private static final String PLACEMENT_REWARDED = "Rewarded_Android";
    private static final String PLACEMENT_INTERSTITIAL = "Interstitial_Android";
    private static final String PLACEMENT_BANNER = "Banner_Android";

    private static final long REWARDED_LOAD_TIMEOUT_MS = 10000L;


    private final Activity activity;
    private final FrameLayout bannerBox;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private boolean initialized;
    private boolean initializing;
    private boolean destroyed;
    private boolean rewardedLoaded;
    private boolean interstitialLoaded;
    private boolean libraryVisible = false;
    private long lastInterstitialAt;
    private BannerAd bannerAd;
    private boolean bannerLoaded;
    /** Set by the shell: Unity had nothing to show, so Petal gets the banner slot. */
    private Runnable bannerFallback;

    UnityAdAdapter(Activity activity, FrameLayout bannerBox) {
        this.activity = activity;
        this.bannerBox = bannerBox;
    }

    void setBannerFallback(Runnable fallback) { this.bannerFallback = fallback; }

    private void bannerNoFill() {
        if (bannerFallback != null) bannerFallback.run();
    }

    /** Initialise once, early, before the first ad is needed. */
    public void init() {
        if (initialized || initializing || destroyed || GAME_ID.isEmpty()) {
            return;
        }
        if (!AdConsent.isResolved(activity)) {
            return; // never contact Unity before the consent question is answered
        }
        initializing = true;
        try {
            final boolean granted = AdConsent.isGranted(activity);
            UnityAds.setUserConsent(granted);
            UnityAds.setNonBehavioral(!granted);
            UnityAds.initialize(activity, GAME_ID, TEST_MODE, new IUnityAdsInitializationListener() {
                @Override
                public void onInitializationComplete() {
                    initializing = false;
                    if (destroyed) return;
                    initialized = true;
                    preloadRewarded();
                    preloadInterstitial();
                    loadBanner();
                }

                @Override
                public void onInitializationFailed(UnityAds.UnityAdsInitializationError error, String message) {
                    // Offline or no fill at init: stay quiet, the games do not care.
                    initializing = false;
                    initialized = false;
                }
            });
        } catch (Throwable t) {
            initializing = false;
            initialized = false;
        }
    }

    // ---------------------------------------------------------------- rewarded

    /**
     * Shows a rewarded ad. onReward runs only if the player watched the ad to the end.
     * onFailure runs otherwise (used only for an optional, online-only message).
     */
    public void showRewarded(final Runnable onReward, final Runnable onFailure) {
        if (destroyed || !UnityAds.isInitialized()) {
            fail(onFailure);
            return;
        }
        if (rewardedLoaded) {
            presentRewarded(onReward, onFailure);
            return;
        }
        final boolean[] settled = new boolean[1];
        final Runnable timeout = new Runnable() {
            @Override
            public void run() {
                if (settled[0]) {
                    return;
                }
                settled[0] = true;
                fail(onFailure);
            }
        };
        handler.postDelayed(timeout, REWARDED_LOAD_TIMEOUT_MS);
        UnityAds.load(PLACEMENT_REWARDED, new IUnityAdsLoadListener() {
            @Override
            public void onUnityAdsAdLoaded(String placementId) {
                if (settled[0]) {
                    return;
                }
                settled[0] = true;
                handler.removeCallbacks(timeout);
                rewardedLoaded = true;
                presentRewarded(onReward, onFailure);
            }

            @Override
            public void onUnityAdsFailedToLoad(String placementId, UnityAds.UnityAdsLoadError error, String message) {
                if (settled[0]) {
                    return;
                }
                settled[0] = true;
                handler.removeCallbacks(timeout);
                rewardedLoaded = false;
                fail(onFailure);
            }
        });
    }

    private void presentRewarded(final Runnable onReward, final Runnable onFailure) {
        UnityAds.show(activity, PLACEMENT_REWARDED, new UnityAdsShowOptions(), new IUnityAdsShowListener() {
            @Override
            public void onUnityAdsShowFailure(String placementId, UnityAds.UnityAdsShowError error, String message) {
                rewardedLoaded = false;
                fail(onFailure);
                handler.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        preloadRewarded();
                    }
                }, 5000L);
            }

            @Override
            public void onUnityAdsShowStart(String placementId) {
            }

            @Override
            public void onUnityAdsShowClick(String placementId) {
            }

            @Override
            public void onUnityAdsShowComplete(String placementId, UnityAds.UnityAdsShowCompletionState state) {
                rewardedLoaded = false;
                if (state == UnityAds.UnityAdsShowCompletionState.COMPLETED) {
                    if (onReward != null) {
                        onReward.run();
                    }
                } else {
                    if (onFailure != null) onFailure.run();
                }
                handler.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        preloadRewarded();
                    }
                }, 3000L);
            }
        });
    }

    private void preloadRewarded() {
        if (destroyed || !UnityAds.isInitialized() || rewardedLoaded) {
            return;
        }
        UnityAds.load(PLACEMENT_REWARDED, new IUnityAdsLoadListener() {
            @Override
            public void onUnityAdsAdLoaded(String placementId) {
                rewardedLoaded = true;
            }

            @Override
            public void onUnityAdsFailedToLoad(String placementId, UnityAds.UnityAdsLoadError error, String message) {
                rewardedLoaded = false;
            }
        });
    }

    // ------------------------------------------------------------ interstitial

    private void preloadInterstitial() {
        if (destroyed || !UnityAds.isInitialized() || interstitialLoaded) {
            return;
        }
        UnityAds.load(PLACEMENT_INTERSTITIAL, new IUnityAdsLoadListener() {
            @Override
            public void onUnityAdsAdLoaded(String placementId) {
                interstitialLoaded = true;
            }

            @Override
            public void onUnityAdsFailedToLoad(String placementId, UnityAds.UnityAdsLoadError error, String message) {
                interstitialLoaded = false;
            }
        });
    }

    /** Called when the player leaves a game: a natural break, never on launch. */
    public void onGameClosed() {
        libraryVisible = true;
        showBannerIfReady();
        if (!interstitialLoaded) preloadInterstitial();
    }

    @Override
    public void showBannerNow() {
        libraryVisible = true;
        showBannerIfReady();
    }

    @Override
    public void hideBannerNow() {
        libraryVisible = false;
        hideBanner();
    }

    @Override
    public boolean showInterstitialNow() {
        if (destroyed || !UnityAds.isInitialized() || !interstitialLoaded) {
            if (!destroyed && UnityAds.isInitialized()) preloadInterstitial();
            return false;
        }
        interstitialLoaded = false;
        lastInterstitialAt = System.currentTimeMillis();
        try {
            UnityAds.show(activity, PLACEMENT_INTERSTITIAL, new UnityAdsShowOptions(), new IUnityAdsShowListener() {
                @Override
                public void onUnityAdsShowFailure(String placementId, UnityAds.UnityAdsShowError error, String message) {
                    preloadInterstitial();
                }

                @Override
                public void onUnityAdsShowStart(String placementId) {
                }

                @Override
                public void onUnityAdsShowClick(String placementId) {
                }

                @Override
                public void onUnityAdsShowComplete(String placementId, UnityAds.UnityAdsShowCompletionState state) {
                    handler.postDelayed(new Runnable() {
                        @Override
                        public void run() {
                            preloadInterstitial();
                        }
                    }, 30000L);
                }
            });
            return true;
        } catch (Throwable t) {
            preloadInterstitial();
            return false;
        }
    }

    public void onGameOpened() {
        libraryVisible = false;
        hideBanner();
    }

    // ------------------------------------------------------------------ banner

    private void loadBanner() {
        if (destroyed || !UnityAds.isInitialized()) {
            return;
        }
        try {
            BannerConfiguration config = new BannerConfiguration.Builder(
                    PLACEMENT_BANNER,
                    BannerSize.Companion.getStandard(),
                    new BannerShowListener() {
                        @Override
                        public void onImpression(BannerAd ad) {
                        }

                        @Override
                        public void onClicked(BannerAd ad) {
                        }

                        @Override
                        public void onFailedToShow(BannerAd ad, UnityAdsError error) {
                            bannerLoaded = false;
                            hideBanner();
                            bannerNoFill();
                        }
                    }).build();

            BannerAd.load(config, new LoadListener<BannerAd>() {
                @Override
                public void onAdLoaded(BannerAd ad, UnityAdsError error) {
                    if (ad == null || error != null) {
                        bannerLoaded = false;
                        bannerNoFill();
                        return;
                    }
                    bannerAd = ad;
                    bannerLoaded = true;
                    showBannerIfReady();
                }
            });
        } catch (Throwable t) {
            bannerLoaded = false;
            bannerNoFill();
        }
    }

    private void showBannerIfReady() {
        if (destroyed || !bannerLoaded || bannerAd == null || !libraryVisible) {
            return;
        }
        try {
            View view = bannerAd.getView();
            if (view == null) {
                return;
            }
            if (view.getParent() != bannerBox) {
                bannerBox.removeAllViews();
                bannerBox.addView(view, new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                        android.view.Gravity.CENTER));
            }
            bannerBox.setVisibility(View.VISIBLE);
        } catch (Throwable t) {
            hideBanner();
        }
    }

    private void hideBanner() {
        try {
            bannerBox.setVisibility(View.GONE);
        } catch (Throwable ignored) {
        }
    }

    @Override public void destroy() {
        destroyed = true;
        handler.removeCallbacksAndMessages(null);
        bannerBox.removeAllViews();
        hideBanner();
    }

    // ------------------------------------------------------------------- utils

    private void fail(Runnable onFailure) {
        if (onFailure != null) {
            onFailure.run();
        }
    }

    public boolean isOnline() {
        try {
            ConnectivityManager cm = (ConnectivityManager) activity.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) {
                return false;
            }
            NetworkInfo info = cm.getActiveNetworkInfo();
            return info != null && info.isConnected();
        } catch (Throwable t) {
            return false;
        }
    }

    /** Toast used for the online no-fill case only; offline stays silent. */
    public void toastNoAd() {
        try {
            Toast.makeText(activity, R.string.ad_unavailable, Toast.LENGTH_SHORT).show();
        } catch (Throwable ignored) {
        }
    }
}
