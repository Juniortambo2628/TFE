<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\UserSecuritySetting;
use App\Services\TwoFactorService;
use App\Traits\HandlesPostLogin;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Inertia;
use Inertia\Response;

class TwoFactorChallengeController extends Controller
{
    use HandlesPostLogin;

    /** Wrong codes allowed before the account's challenge locks. */
    public const MAX_ATTEMPTS = 5;

    public const LOCK_SECONDS = 900;

    protected $twoFactorService;

    public function __construct(TwoFactorService $twoFactorService)
    {
        $this->twoFactorService = $twoFactorService;
    }

    /**
     * Display the 2FA challenge view.
     */
    public function create(Request $request): Response|RedirectResponse
    {
        if (! $request->session()->has('login.id')) {
            return redirect()->route('login');
        }

        return Inertia::render('Auth/TwoFactorChallenge');
    }

    /**
     * Verify the 2FA code and log the user in.
     */
    public function store(Request $request)
    {
        $request->validate([
            'code' => 'required_without:recovery_code|nullable|string|max:20',
            'recovery_code' => 'nullable|string|max:40',
        ]);

        if (! $request->session()->has('login.id')) {
            return redirect()->route('login');
        }

        $user = User::findOrFail($request->session()->get('login.id'));

        // Counted per ACCOUNT, not per address or session: whoever is here
        // already has the password and could simply start again.
        $key = 'two-factor:'.$user->id;
        if (RateLimiter::tooManyAttempts($key, self::MAX_ATTEMPTS)) {
            return back()->withErrors(['code' => 'Too many wrong codes. Try again in '
                .max(1, (int) ceil(RateLimiter::availableIn($key) / 60)).' minute(s).']);
        }

        // One counter for both kinds of code, so a second kind is not a second
        // set of guesses.
        $recovery = $request->filled('recovery_code');
        $accepted = $recovery
            ? $this->twoFactorService->useRecoveryCode($user, $request->recovery_code)
            : $this->twoFactorService->verifyCode(
                Crypt::decryptString(UserSecuritySetting::where('user_id', $user->id)->firstOrFail()->two_factor_secret),
                $request->code,
            );

        if ($accepted) {
            RateLimiter::clear($key);
            Auth::login($user, $request->session()->get('login.remember', false));

            $request->session()->forget(['login.id', 'login.remember']);
            $request->session()->regenerate();

            // The other two sign-in paths do this; a two-factor sign-in was
            // missing from the login history and raised no alert.
            $this->recordLoginAndNotify($request, $user);

            $left = $this->twoFactorService->recoveryCodesLeft(UserSecuritySetting::where('user_id', $user->id)->first());

            return redirect()->intended($this->dashboardRouteFor($user))
                ->with($recovery ? ['success' => "Recovery code used. You have {$left} left; you can make new ones on the Security page."] : []);
        }

        RateLimiter::hit($key, self::LOCK_SECONDS);

        if ($recovery) {
            return back()->withErrors(['recovery_code' => 'That recovery code is not valid, or has been used already.']);
        }

        return back()->withErrors(['code' => 'The provided two-factor authentication code was invalid.']);
    }
}
