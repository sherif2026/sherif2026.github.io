package com.pearlbay.game;

/**
 * Which network leads the waterfall. Both are always asked; this only names the first one.
 * Unity leads because it is the larger demand source; Petal is asked whenever Unity comes back
 * empty. The device no longer decides: a Huawei phone asks Unity first too.
 */
final class AdRoute {
    enum Result { UNITY, PETAL, NONE }

    private AdRoute() {}

    static Result select(boolean unityConfigured, boolean petalConfigured) {
        if (unityConfigured) return Result.UNITY;
        return petalConfigured ? Result.PETAL : Result.NONE;
    }
}
