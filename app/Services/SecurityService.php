<?php

namespace App\Services;

use App\Http\Controllers\Auth\TwoFactorChallengeController;
use App\Models\LoginHistory;
use App\Models\User;
use App\Models\UserSecuritySetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rules\Password;

class SecurityService
{
    protected TwoFactorService $twoFactorService;

    public function __construct(TwoFactorService $twoFactorService)
    {
        $this->twoFactorService = $twoFactorService;
    }

    public function getSecurityData($user): array
    {
        $settings = UserSecuritySetting::firstOrCreate(
            ['user_id' => $user->id],
            [
                'two_factor_enabled' => false,
                'login_notifications' => true,
            ]
        );

        $loginHistory = LoginHistory::where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->limit(10)
            ->get()
            ->map(fn ($login) => [
                'id' => $login->id,
                'ip_address' => $login->ip_address,
                'device' => $login->device ?? 'Unknown',
                'location' => $login->location ?? 'Unknown',
                'successful' => $login->successful,
                'created_at' => $login->created_at->diffForHumans(),
            ]);

        $securityData = [
            'two_factor_enabled' => $settings->two_factor_enabled,
            'login_notifications' => $settings->login_notifications,
            'recovery_codes_left' => $settings->two_factor_enabled ? $this->twoFactorService->recoveryCodesLeft($settings) : null,
            'last_password_change' => $settings->last_password_change?->diffForHumans() ?? 'Never',
        ];

        $stats = [
            'login_count' => LoginHistory::where('user_id', $user->id)->count(),
            'failed_logins' => LoginHistory::where('user_id', $user->id)->where('successful', false)->count(),
            'days_since_password_change' => $settings->last_password_change
                ? $settings->last_password_change->diffInDays(now())
                : 999,
        ];

        return [
            'security_settings' => $securityData,
            'loginHistory' => $loginHistory,
            'stats' => $stats,
            'passkeys' => $user->passkeys()
                ->orderByDesc('created_at')
                ->get()
                ->map(fn ($p) => [
                    'id' => $p->id,
                    // "iCloud Keychain", "Windows Hello"…, when the device says.
                    'alias' => $p->authenticator ?? ($p->name !== 'Passkey' ? $p->name : null),
                    'created_at' => $p->created_at?->toIso8601String(),
                ]),
        ];
    }

    public function changePassword(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => 'required|string',
            'password' => ['required', 'confirmed', Password::min(8)->mixedCase()->numbers()],
        ]);

        $user = $request->user();

        if (! Hash::check($validated['current_password'], $user->password)) {
            return back()->withErrors(['current_password' => 'Current password is incorrect']);
        }

        $user->update([
            'password' => Hash::make($validated['password']),
        ]);

        UserSecuritySetting::where('user_id', $user->id)->update([
            'last_password_change' => now(),
        ]);

        return back()->with('success', 'Password changed successfully');
    }

    public function toggleTwoFactor(Request $request): RedirectResponse
    {
        $user = $request->user();
        $settings = UserSecuritySetting::where('user_id', $user->id)->first();

        if ($settings && $settings->two_factor_enabled) {
            // An open session is not enough to take the second factor off
            // (Dec 2026). A code rather than the password: somebody who signed
            // up with Google has no password they know.
            $request->validate(['code' => 'nullable|string|max:40']);

            if ($error = $this->checkSecondFactor($user, $settings, (string) $request->code, allowRecovery: true)) {
                return back()->withErrors(['disable_code' => $error]);
            }

            $this->twoFactorService->disable($user);

            return back()->with('success', 'Two-factor authentication disabled');
        }

        $secret = $this->twoFactorService->generateSecretKey();
        $qrCodeSvg = $this->twoFactorService->getQrCodeSvg(
            config('app.name'),
            $user->email,
            $secret
        );

        return back()->with('two_factor_setup', [
            'secret' => $secret,
            'qr_code' => $qrCodeSvg,
        ]);
    }

    public function confirmTwoFactor(Request $request): RedirectResponse
    {
        $request->validate([
            'code' => 'required|string',
            'secret' => 'required|string',
        ]);

        $user = $request->user();

        // The secret comes from the request, so with two-factor already on
        // this would swap the authenticator without a code from the old one.
        if (UserSecuritySetting::where('user_id', $user->id)->value('two_factor_enabled')) {
            return back()->withErrors(['two_factor_code' => 'Two-factor is already on. Turn it off first to use another app.']);
        }

        if ($this->twoFactorService->verifyCode($request->secret, $request->code)) {
            $codes = $this->twoFactorService->enable($user, $request->secret);

            return back()
                ->with('success', 'Two-factor authentication enabled successfully!')
                ->with('two_factor_recovery_codes', $codes);
        }

        return back()->withErrors(['two_factor_code' => 'Invalid verification code. Please try again.']);
    }

    /**
     * New recovery codes, for a current code from the authenticator app: an
     * unattended open session must not be enough to walk away with them.
     */
    public function newRecoveryCodes(Request $request): RedirectResponse
    {
        $request->validate(['code' => 'required|string|max:20']);

        $user = $request->user();
        $settings = UserSecuritySetting::where('user_id', $user->id)->first();
        abort_unless($settings?->two_factor_enabled, 404);

        if ($error = $this->checkSecondFactor($user, $settings, $request->code)) {
            return back()->withErrors(['recovery_code' => $error]);
        }

        return back()->with('two_factor_recovery_codes', $this->twoFactorService->replaceRecoveryCodes($user));
    }

    /**
     * Check a code from the authenticator app (or, where allowed, a recovery
     * code, which is then used up). It shares the sign-in challenge's limit,
     * since it checks the same codes.
     *
     * @return string|null what to tell the person, or null when it is right
     */
    private function checkSecondFactor(User $user, UserSecuritySetting $settings, string $code, bool $allowRecovery = false): ?string
    {
        $key = 'two-factor:'.$user->id;
        if (RateLimiter::tooManyAttempts($key, TwoFactorChallengeController::MAX_ATTEMPTS)) {
            return 'Too many wrong codes. Try again in '
                .max(1, (int) ceil(RateLimiter::availableIn($key) / 60)).' minute(s).';
        }

        $digits = preg_replace('/\s+/', '', $code);
        $right = preg_match('/^\d{6}$/', $digits)
            ? $this->twoFactorService->verifyCode(Crypt::decryptString($settings->two_factor_secret), $digits)
            : $allowRecovery && $this->twoFactorService->useRecoveryCode($user, $code);

        if (! $right) {
            RateLimiter::hit($key, TwoFactorChallengeController::LOCK_SECONDS);

            return $allowRecovery
                ? 'That code is not right. Use the one your app is showing now, or an unused recovery code.'
                : 'That code is not right. Use the one your app is showing now.';
        }

        RateLimiter::clear($key);

        return null;
    }

    /**
     * Turn login notifications on or off.
     *
     * Sprint 53 — honours the posted value when the client sends one, and
     * creates the settings row if it is missing. Before, it ignored the
     * payload and blind-flipped whatever was stored, so two quick clicks
     * (or a re-sent request) landed back where they started; and with no row
     * yet it silently did nothing at all and still reported success.
     */
    public function toggleLoginNotifications(Request $request): RedirectResponse
    {
        $user = $request->user();

        $settings = UserSecuritySetting::firstOrCreate(
            ['user_id' => $user->id],
            ['two_factor_enabled' => false, 'login_notifications' => true],
        );

        $settings->update([
            'login_notifications' => $request->has('login_notifications')
                ? $request->boolean('login_notifications')
                : ! $settings->login_notifications,
        ]);

        return back()->with('success', 'Login notifications updated');
    }
}
