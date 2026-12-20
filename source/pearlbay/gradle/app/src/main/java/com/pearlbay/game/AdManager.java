package com.pearlbay.game;

import android.app.Activity;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.NetworkInfo;
import android.os.Build;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.Toast;

/**
 * Both networks, every format.
 *
 * Unity leads and Petal catches a no-fill: banner, interstitial and rewarded all waterfall, on
 * every device, instead of routing by whether Google Play happens to be installed. Two banners
 * never show at once: each network gets its own slot inside the banner box and only the active
 * one is visible.
 *
 * Everything here fails silently. The games work with no ads at all.
 */
final class AdManager {
    private static final String TAG = "CeliaAds";

    /** One interstitial per break, never more often than this. */
    private static final long INTERSTITIAL_GAP_MS = 120000L;

    private final Activity activity;
    private final FrameLayout container;
    private final FrameLayout unitySlot;
    private final FrameLayout petalSlot;
    private final AdAdapter unityAdapter;
    private final AdAdapter petalAdapter;
    private final AdRoute.Result route;
    private AdAdapter bannerOwner;
    private boolean bannerWanted;
    private long lastInterstitialAt;
    private volatile boolean enabled;

    private AdManager(Activity activity, FrameLayout container) {
        this.activity = activity;
        this.container = container;
        unitySlot = new FrameLayout(activity);
        petalSlot = new FrameLayout(activity);
        unitySlot.setVisibility(View.GONE);
        petalSlot.setVisibility(View.GONE);
        if (container != null) {
            container.addView(unitySlot, new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT));
            container.addView(petalSlot, new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT));
        }

        boolean unity = (BuildConfig.DUAL_PRODUCTION_ENABLED || BuildConfig.PETAL_TEST_ADS || BuildConfig.UNITY_ONLY) && !BuildConfig.UNITY_ANDROID_GAME_ID.isEmpty();
        boolean petal = !BuildConfig.UNITY_ONLY && (BuildConfig.PETAL_TEST_ADS || BuildConfig.DUAL_PRODUCTION_ENABLED)
            && !BuildConfig.PETAL_BANNER_ID.isEmpty() && !BuildConfig.PETAL_INTERSTITIAL_ID.isEmpty();
        route = AdRoute.select(unity, petal);

        unityAdapter = unity ? new UnityAdAdapter(activity, unitySlot) : null;
        petalAdapter = petal ? new PetalAdAdapter(activity, petalSlot) : null;
        if (unityAdapter instanceof UnityAdAdapter) {
            ((UnityAdAdapter) unityAdapter).setBannerFallback(new Runnable() {
                @Override public void run() { fallBackToPetalBanner(); }
            });
        }
        bannerOwner = unityAdapter != null ? unityAdapter : petalAdapter;
        bannerWanted = true;
        StringBuilder chain = new StringBuilder();
        if (unityAdapter != null) chain.append("unity ");
        if (petalAdapter != null) chain.append("petal ");
        Log.i(TAG, "Waterfall: " + (chain.length() == 0 ? "nothing configured" : chain.toString().trim()));
        // Production ads start only once the consent question has an answer. Petal is prepared
        // here, with that answer, because its default without one is personalised ads.
        if (BuildConfig.DUAL_PRODUCTION_ENABLED && AdConsent.isResolved(activity)) {
            PetalAdAdapter.prepare(activity);
            enabled = unityAdapter != null || petalAdapter != null;
        }
        if (BuildConfig.UNITY_ONLY) {
            enabled = unityAdapter != null;
        }
        if (enabled) showBanner();
    }

    static AdManager get(Activity activity, FrameLayout container) { return new AdManager(activity, container); }

    boolean hasPetalQaRoute() { return BuildConfig.PETAL_TEST_ADS && petalAdapter != null; }

    boolean approveQaAdSession() {
        if (!hasPetalQaRoute()) return false;
        PetalAdAdapter.prepare(activity);
        enabled = true;
        init();
        return true;
    }

    /** Starts both SDKs. Nothing is requested before the consent answer exists. */
    void init() {
        if (!enabled) return;
        if (unityAdapter != null) unityAdapter.init();
        if (petalAdapter != null) petalAdapter.init();
        if (bannerWanted) showBanner();
    }

    /** Called after the consent dialog is answered: the SDKs may now be initialised. */
    void onConsentResolved() {
        if (!AdConsent.isResolved(activity)) return;
        // Petal is only prepared for the dual build; Unity must initialise in the
        // unity-only build too, or the rewarded button never appears at all
        if (BuildConfig.DUAL_PRODUCTION_ENABLED) {
            PetalAdAdapter.prepare(activity);
        }
        enabled = unityAdapter != null || petalAdapter != null;
        init();
    }

    // ------------------------------------------------------------------ banner

    /** A menu or result screen is in front: show the banner of the network that owns the slot. */
    void onGameOpened() {
        bannerWanted = false;
        hideBanner();
    }

    /** Play has ended: banner back, and one interstitial if the gap allows it. */
    void onGameClosed() {
        if (!enabled) return;
        showBanner();
        maybeInterstitial();
    }

    private void showBanner() {
        bannerWanted = true;
        if (!enabled) return;
        if (container != null) container.setVisibility(View.VISIBLE);
        if (bannerOwner == unityAdapter && unityAdapter != null) {
            petalSlot.setVisibility(View.GONE);
            unitySlot.setVisibility(View.VISIBLE);
            unityAdapter.showBannerNow();
        } else if (bannerOwner == petalAdapter && petalAdapter != null) {
            unitySlot.setVisibility(View.GONE);
            petalSlot.setVisibility(View.VISIBLE);
            petalAdapter.showBannerNow();
        }
    }

    private void hideBanner() {
        if (unityAdapter != null) unityAdapter.hideBannerNow();
        if (petalAdapter != null) petalAdapter.hideBannerNow();
        unitySlot.setVisibility(View.GONE);
        petalSlot.setVisibility(View.GONE);
        if (container != null) container.setVisibility(View.GONE);
    }

    /** Unity had nothing to show: Petal owns the banner slot from here on. */
    private void fallBackToPetalBanner() {
        if (petalAdapter == null || bannerOwner == petalAdapter) return;
        bannerOwner = petalAdapter;
        unitySlot.setVisibility(View.GONE);
        if (bannerWanted) showBanner();
    }

    // ------------------------------------------------------------- interstitial

    private void maybeInterstitial() {
        long now = SystemClock.elapsedRealtime();
        if (now - lastInterstitialAt < INTERSTITIAL_GAP_MS) return;
        if (unityAdapter != null && unityAdapter.showInterstitialNow()) {
            lastInterstitialAt = now;
            return;
        }
        if (petalAdapter != null && petalAdapter.showInterstitialNow()) {
            lastInterstitialAt = now;
        }
    }

    // ----------------------------------------------------------------- rewarded

    /** Rewarded: waterfall with memory, the network that filled last is asked first. */
    void showRewarded(final Runnable completed, final Runnable unavailable) {
        if (!canOfferAds()) { unavailable.run(); return; }
        final AdAdapter first = preferredRewarded();
        final AdAdapter second = (first == unityAdapter) ? petalAdapter : unityAdapter;
        if (first == null) { unavailable.run(); return; }
        first.showRewarded(new Runnable() {
            @Override public void run() { rememberRewarded(first); completed.run(); }
        }, new Runnable() {
            @Override public void run() {
                if (second != null) {
                    second.showRewarded(new Runnable() {
                        @Override public void run() { rememberRewarded(second); completed.run(); }
                    }, unavailable);
                } else { unavailable.run(); }
            }
        });
    }

    private AdAdapter preferredRewarded() {
        boolean petalLast = "petal".equals(activity
                .getSharedPreferences("celia_net", Activity.MODE_PRIVATE).getString("rewarded", ""));
        if (petalLast) return petalAdapter != null ? petalAdapter : unityAdapter;
        return unityAdapter != null ? unityAdapter : petalAdapter;
    }

    private void rememberRewarded(AdAdapter served) {
        activity.getSharedPreferences("celia_net", Activity.MODE_PRIVATE)
                .edit().putString("rewarded", served == petalAdapter ? "petal" : "unity").apply();
    }

    // -------------------------------------------------------------------- state

    void pause() {
        if (unityAdapter != null) unityAdapter.pause();
        if (petalAdapter != null) petalAdapter.pause();
    }

    void resume() {
        if (!enabled) return;
        if (unityAdapter != null) unityAdapter.resume();
        if (petalAdapter != null) petalAdapter.resume();
        if (bannerWanted) showBanner();
    }

    void destroy() {
        if (unityAdapter != null) unityAdapter.destroy();
        if (petalAdapter != null) petalAdapter.destroy();
        enabled = false;
    }

    /** Whether ads are configured and the consent answer exists. Never a network guess. */
    boolean canOfferAds() { return enabled && (unityAdapter != null || petalAdapter != null); }

    boolean isOnline() {
        try {
            ConnectivityManager cm = (ConnectivityManager)activity.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            if (Build.VERSION.SDK_INT >= 23) {
                NetworkCapabilities caps = cm.getNetworkCapabilities(cm.getActiveNetwork());
                return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
            }
            NetworkInfo n = cm.getActiveNetworkInfo();
            return n != null && n.isConnected();
        } catch (RuntimeException e) { return false; }
    }

    void toastNoAd() { Toast.makeText(activity, R.string.ad_unavailable, Toast.LENGTH_SHORT).show(); }
}
