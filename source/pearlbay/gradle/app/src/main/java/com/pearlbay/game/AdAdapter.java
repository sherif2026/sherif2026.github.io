package com.pearlbay.game;

/** One ad network. Both are asked, in order, for every format. */
interface AdAdapter {
    void init();
    void onGameOpened();
    void onGameClosed();
    void showRewarded(Runnable completed, Runnable unavailable);

    /** The shell gave this network the banner slot. */
    default void showBannerNow() {}

    /** The shell took the banner slot away, or play started. */
    default void hideBannerNow() {}

    /** One interstitial, now. False means nothing was shown and the other network should be asked. */
    default boolean showInterstitialNow() { return false; }

    default void pause() {}
    default void resume() { init(); }
    void destroy();
}
