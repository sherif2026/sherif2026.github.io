package com.pearlbay.game;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import com.huawei.hms.ads.AdListener;
import com.huawei.hms.ads.AdParam;
import com.huawei.hms.ads.BannerAdSize;
import com.huawei.hms.ads.HwAds;
import com.huawei.hms.ads.InterstitialAd;
import com.huawei.hms.ads.RequestOptions;
import com.huawei.hms.ads.banner.BannerView;
import com.huawei.hms.ads.reward.Reward;
import com.huawei.hms.ads.reward.RewardAd;
import com.huawei.hms.ads.reward.RewardAdLoadListener;
import com.huawei.hms.ads.reward.RewardAdStatusListener;

final class PetalAdAdapter implements AdAdapter {
    private static final String TAG = "CeliaPetalAds";
    private static final long INTERSTITIAL_GAP_MS = 120000L;
    private static final long REWARD_LOAD_TIMEOUT_MS = 10000L;
    private final Activity activity;
    private final FrameLayout host;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private BannerView banner;
    private InterstitialAd interstitial;
    private RewardAd reward;
    private boolean initialized, destroyed, visible = false, bannerLoaded, foreground = true, fullscreen;
    private long lastInterstitial = -INTERSTITIAL_GAP_MS;

    PetalAdAdapter(Activity activity, FrameLayout host) { this.activity = activity; this.host = host; }
    private static AdParam request() { return new AdParam.Builder().build(); }

    /**
     * Initialises the Petal SDK and records the consent answer.
     *
     * Huawei's default is the dangerous one: "If your ad request does not contain the user consent
     * result, Petal Ads will return personalized ads by default." So a refusal has to be stated
     * explicitly on every request, and it is set here as the SDK-wide request option.
     */
    static void prepare(Activity activity) {
        if (activity == null) return;
        try {
            HwAds.init(activity.getApplicationContext());
            int nonPersonalized = AdConsent.isGranted(activity) ? 0 : 1;  // 1 = non-personalised only
            HwAds.setRequestOptions(new RequestOptions.Builder()
                    .setRequestLocation(false)
                    .setNonPersonalizedAd(nonPersonalized)
                    .setHwNonPersonalizedAd(nonPersonalized)
                    .setThirdNonPersonalizedAd(nonPersonalized)
                    .build());
        } catch (RuntimeException | LinkageError ignored) {
        }
    }

    /** 0 = personalised and non-personalised, 1 = non-personalised only (Petal SDK values). */
    private static final Integer NON_PERSONALIZED_ALLOW_ALL = 0;
    private static final Integer NON_PERSONALIZED_ONLY = 1;
    private void onMain(Runnable r) { if (Looper.myLooper() == Looper.getMainLooper()) r.run(); else handler.post(r); }

    @Override public void init() {
        if (initialized || destroyed) return;
        if (!AdConsent.isResolved(activity)) return;  // no ad request before the consent answer exists
        try {
            // Request options are set once, in prepare(), from the consent answer. Setting them
            // here as well is how a hardcoded value silently overrides the user's choice.
            HwAds.init(activity.getApplicationContext());
            initialized = true;
            Log.i(TAG, "initialized; test units=" + BuildConfig.PETAL_TEST_ADS);
            buildBanner();
            buildInterstitial();
        } catch (RuntimeException | LinkageError e) {
            initialized = false;
            Log.w(TAG, "initialization failed", e);
        }
    }

    private void buildBanner() {
        banner = new BannerView(activity);
        banner.setAdId(BuildConfig.PETAL_BANNER_ID);
        banner.setBannerAdSize(BannerAdSize.BANNER_SIZE_320_50);
        banner.setAdListener(new AdListener() {
            @Override public void onAdLoaded() { onMain(() -> { if (!destroyed) { bannerLoaded = true; showBanner(); Log.i(TAG, "banner loaded"); } }); }
            @Override public void onAdFailed(int code) { onMain(() -> { bannerLoaded = false; showBanner(); Log.w(TAG, "banner failed: " + code); }); }
            @Override public void onAdImpression() { Log.i(TAG, "banner impression; test unit=" + BuildConfig.PETAL_TEST_ADS); }
        });
        int height = Math.round(50 * activity.getResources().getDisplayMetrics().density);
        host.addView(banner, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, height, Gravity.CENTER));
        banner.loadAd(request());
    }
    private void showBanner() { host.setVisibility(!destroyed && foreground && visible && bannerLoaded ? View.VISIBLE : View.GONE); }
    private void buildInterstitial() {
        interstitial = new InterstitialAd(activity);
        interstitial.setAdId(BuildConfig.PETAL_INTERSTITIAL_ID);
        interstitial.setAdListener(new AdListener() {
            @Override public void onAdClosed() { onMain(() -> { fullscreen = false; preloadInterstitial(); }); }
            @Override public void onAdFailed(int code) { onMain(() -> { fullscreen = false; Log.w(TAG, "interstitial failed: " + code); }); }
            @Override public void onAdImpression() { Log.i(TAG, "interstitial impression; test unit=" + BuildConfig.PETAL_TEST_ADS); }
        });
        preloadInterstitial();
    }
    private void preloadInterstitial() {
        if (!AdConsent.isResolved(activity)) return;  // no ad request before the consent answer exists
        if (!destroyed && interstitial != null && !interstitial.isLoading() && !interstitial.isLoaded()) interstitial.loadAd(request());
    }
    @Override public void onGameOpened() { visible = false; showBanner(); }
    @Override public void onGameClosed() {
        if (!initialized || destroyed) return;
        visible = true;
        showBanner();
        preloadInterstitial();
    }

    /** The shell gave Petal the banner slot. */
    @Override public void showBannerNow() { visible = true; showBanner(); }

    /** The shell took the banner slot away, or play started. */
    @Override public void hideBannerNow() { visible = false; showBanner(); }

    /**
     * One interstitial, now. False means nothing was shown and the caller should ask the other
     * network; the request is paced by the shell, not here.
     */
    @Override public boolean showInterstitialNow() {
        if (!initialized || destroyed || !foreground || fullscreen) return false;
        if (interstitial == null || !interstitial.isLoaded()) { preloadInterstitial(); return false; }
        fullscreen = true;
        lastInterstitial = SystemClock.elapsedRealtime();
        try {
            interstitial.show(activity);
            return true;
        } catch (RuntimeException e) {
            fullscreen = false;
            Log.w(TAG, "interstitial could not show", e);
            preloadInterstitial();
            return false;
        }
    }

    @Override public void showRewarded(Runnable completed, Runnable unavailable) {
        if (BuildConfig.PETAL_REWARDED_ID.isEmpty()) { if (unavailable != null) unavailable.run(); return; }
        if (!AdConsent.isResolved(activity)) { if (unavailable != null) unavailable.run(); return; }
        if (!initialized || destroyed || !foreground || fullscreen) { unavailable.run(); return; }
        fullscreen = true;
        final boolean[] done = {false};
        final boolean[] wasRewarded = {false};
        final Runnable noReward = () -> {
            if (done[0]) return;
            done[0] = true;
            fullscreen = false;
            if (!destroyed) unavailable.run();
        };
        handler.postDelayed(noReward, REWARD_LOAD_TIMEOUT_MS);
        try {
            if (reward != null) reward.destroy();
            final RewardAd ad = new RewardAd(activity, BuildConfig.PETAL_REWARDED_ID);
            reward = ad;
            ad.loadAd(request(), new RewardAdLoadListener() {
                @Override public void onRewardedLoaded() {
                    onMain(() -> {
                        if (done[0] || destroyed) return;
                        handler.removeCallbacks(noReward);
                        if (!foreground) { noReward.run(); return; }
                        try {
                            ad.show(activity, new RewardAdStatusListener() {
                                @Override public void onRewardAdFailedToShow(int code) { onMain(() -> { Log.w(TAG,"reward show failed: " + code); noReward.run(); }); }
                                @Override public void onRewarded(Reward r) {
                                    onMain(() -> {
                                        if (!done[0] && !wasRewarded[0] && !destroyed) {
                                            wasRewarded[0] = true;
                                            Log.i(TAG,"rewarded callback; test unit=" + BuildConfig.PETAL_TEST_ADS);
                                            completed.run();
                                        }
                                    });
                                }
                                @Override public void onRewardAdClosed() {
                                    onMain(() -> {
                                        if (wasRewarded[0]) { done[0] = true; fullscreen = false; }
                                        else noReward.run();
                                    });
                                }
                            });
                        } catch (RuntimeException e) { noReward.run(); }
                    });
                }
                @Override public void onRewardAdFailedToLoad(int code) {
                    onMain(() -> { handler.removeCallbacks(noReward); Log.w(TAG,"reward load failed: " + code); noReward.run(); });
                }
            });
        } catch (RuntimeException e) { handler.removeCallbacks(noReward); noReward.run(); }
    }
    @Override public void pause() { foreground = false; showBanner(); if (banner != null) banner.pause(); }
    @Override public void resume() { foreground = true; init(); if (banner != null) banner.resume(); showBanner(); }
    @Override public void destroy() {
        destroyed = true;
        handler.removeCallbacksAndMessages(null);
        if (banner != null) { banner.destroy(); banner = null; }
        if (reward != null) { reward.destroy(); reward = null; }
        host.removeAllViews();
        host.setVisibility(View.GONE);
    }
}
