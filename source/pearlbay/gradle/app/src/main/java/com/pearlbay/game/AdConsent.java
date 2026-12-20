package com.pearlbay.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.SharedPreferences;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Advertising consent, asked once and stored.
 *
 *  - In the EEA and the UK the question is asked on first run, before any ad SDK is initialised.
 *  - Everywhere else the question is not asked and the answer counts as granted, which is what
 *    the GDPR allows outside its territory.
 *  - A refusal is remembered and passed to the SDK as non-behavioural: ads may still show, but
 *    not personalised ones.
 *
 * The region is taken from the device locale. That is a good-faith signal, not a location
 * lookup: a phone in the EEA with a non-EEA locale is not asked, and a phone outside the EEA
 * with an EEA locale is asked unnecessarily. Asking too often is the safe direction.
 *
 * READ THIS BEFORE "FIXING" THE LIST: a player outside EEA/UK and the Huawei-required countries
 * never sees the dialog, and their ads are personalised without a question. That is deliberate.
 * It is not a missing call and it is not an oversight: GDPR consent is territorial, and a
 * consent question in a country it does not apply to is noise that costs a first-run screen.
 * Egypt, where most of these games are played, is outside the list on purpose.
 */
final class AdConsent {

    private static final String PREFS = "celia_ads_consent";
    private static final String KEY_STATE = "state";   // 0 unknown, 1 granted, 2 refused
    private static final String KEY_SHOWN = "asked_at";

    private static final Set<String> EEA_UK = new HashSet<>(Arrays.asList(
            "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU",
            "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES",
            "SE", "IS", "LI", "NO", "GB", "GI",
            // Huawei requires consent in these too, beyond the EEA/UK; asking more people is the safe error.
            "AE", "TW", "ZA", "AR", "BR"));

    private AdConsent() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean inEeaOrUk(Context c) {
        String cc = Locale.getDefault().getCountry();
        return cc != null && EEA_UK.contains(cc.toUpperCase(Locale.ROOT));
    }

    private static int state(Context c) {
        return prefs(c).getInt(KEY_STATE, 0);
    }

    /** True once an answer is stored, or straight away outside the EEA/UK. */
    static boolean isResolved(Context c) {
        return !inEeaOrUk(c) || state(c) != 0;
    }

    /** Personalised ads allowed. Outside the EEA/UK, and on an unanswered question, false. */
    static boolean isGranted(Context c) {
        int s = state(c);
        if (s == 1) return true;
        if (s == 2) return false;
        return !inEeaOrUk(c);
    }

    private static void save(Context c, int value) {
        prefs(c).edit().putInt(KEY_STATE, value)
                .putLong(KEY_SHOWN, System.currentTimeMillis()).apply();
    }

    /**
     * Runs {@code done} once an answer exists: immediately when none is needed, otherwise after
     * the dialog. The dialog is not cancellable, so an app that cannot be answered stays put
     * rather than falling through to an unanswered SDK.
     */
    static void ensure(final Activity activity, final Runnable done) {
        if (!inEeaOrUk(activity) || state(activity) != 0) {
            done.run();
            return;
        }
        final Runnable after = done;
        try {
            new AlertDialog.Builder(activity)
                    .setTitle(R.string.consent_title)
                    .setMessage(R.string.consent_body)
                    .setCancelable(false)
                    .setPositiveButton(R.string.consent_accept, new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int which) {
                            save(activity, 1);
                            after.run();
                        }
                    })
                    // THE REJECT LABEL MUST NEVER BECOME "no ads" / «بدون إعلانات».
                    // Refusing personalisation still serves a non-personalised banner
                    // (UnityAds.setNonBehavioral(true), Petal nonPersonalized=1). If the
                    // label ever promises no ads, that banner becomes a lie and the
                    // shell has to suppress the banner on refuse instead.
                    .setNegativeButton(R.string.consent_reject, new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int which) {
                            save(activity, 2);
                            after.run();
                        }
                    })
                    .show();
        } catch (Throwable t) {
            // No window to show it in: treat as refused rather than sending data unanswered.
            save(activity, 2);
            after.run();
        }
    }
}
