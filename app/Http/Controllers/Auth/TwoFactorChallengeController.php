<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\UserSecuritySetting;
use App\Services\TwoFactorService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Inertia;
use Inertia\Response;

class TwoFactorChallengeController extends Controller
{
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
    public function create(Request $request): Response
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
            'code' => 'required|string',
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

        $securitySetting = UserSecuritySetting::where('user_id', $user->id)->first();
        $secret = Crypt::decryptString($securitySetting->two_factor_secret);

        if ($this->twoFactorService->verifyCode($secret, $request->code)) {
            RateLimiter::clear($key);
            Auth::login($user, $request->session()->get('login.remember', false));

            $request->session()->forget(['login.id', 'login.remember']);
            $request->session()->regenerate();

            return redirect()->intended(route('fan.dashboard'));
        }

        RateLimiter::hit($key, self::LOCK_SECONDS);

        return back()->withErrors(['code' => 'The provided two-factor authentication code was invalid.']);
    }
}
