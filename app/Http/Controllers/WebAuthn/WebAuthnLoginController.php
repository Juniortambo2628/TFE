<?php

namespace App\Http\Controllers\WebAuthn;

use App\Models\User;
use App\Traits\HandlesPostLogin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Laravel\Passkeys\Actions\GenerateVerificationOptions;
use Laravel\Passkeys\Actions\VerifyPasskey;
use Laravel\Passkeys\Http\Requests\PasskeyVerificationRequest;
use Laravel\Passkeys\Support\WebAuthn;
use Throwable;

/**
 * Passkey sign-in.
 *
 * Both endpoints sit on the same `webauthn/login` URI (GET = challenge,
 * POST = assertion), which is why a browser console only ever shows
 * "webauthn/login" when one of them fails.
 *
 * laravel/passkeys does the checking; its own routes are off, because this
 * sign-in owes the same two-factor step, login history and landing page as
 * the password one (HandlesPostLogin). Anything it did not expect becomes a
 * 422 the client can show, with the real reason in the log.
 */
class WebAuthnLoginController
{
    use HandlesPostLogin;

    /**
     * The challenge to sign.
     */
    public function options(Request $request, GenerateVerificationOptions $generate): JsonResponse
    {
        $request->validate(['email' => 'nullable|email|string']);

        try {
            // With an email, name that account's passkeys: a security key that
            // stores nothing itself is only found that way. Without one the
            // browser offers whatever passkey it holds.
            $user = $request->filled('email') ? User::where('email', $request->email)->first() : null;
            $options = $generate($user);
            $request->session()->put('passkey.verification_options', WebAuthn::toJson($options));

            return response()->json(WebAuthn::toBrowserArray($options));
        } catch (Throwable $e) {
            $this->logFailure('options', $e);

            return response()->json([
                'message' => 'We could not start a passkey sign-in just now. Please use your email and password.',
            ], 422);
        }
    }

    /**
     * Log the user in.
     */
    public function login(PasskeyVerificationRequest $request, VerifyPasskey $verify): RedirectResponse|JsonResponse
    {
        try {
            /** @var User $user */
            $user = $verify($request->credential(), $request->verificationOptions())->user;
        } catch (ValidationException) {
            return $this->failed('That passkey was not recognised. Try again, or sign in with your email and password.');
        } catch (Throwable $e) {
            $this->logFailure('login', $e);

            return $this->failed('We could not verify that passkey. Please sign in with your email and password.');
        }

        // A passkey is a single factor. If the account opted into 2FA, it still
        // owes us the second one — the old 204 response skipped this entirely.
        if ($this->requiresTwoFactor($user)) {
            $this->stashTwoFactorChallenge($request, $user, $request->remember());

            return redirect()->route('login.two-factor');
        }

        Auth::login($user, $request->remember());
        $request->session()->regenerate();

        $this->recordLoginAndNotify($request, $user);

        // Inertia cannot navigate on a 204, so the fan used to stay parked on
        // the login screen even though the session had been established.
        return redirect()->intended($this->dashboardRouteFor($user));
    }

    /**
     * A sign-in that did not work out, shaped for whichever client asked.
     */
    protected function failed(string $message): RedirectResponse|JsonResponse
    {
        if (request()->expectsJson() && ! request()->header('X-Inertia')) {
            return response()->json(['message' => $message], 422);
        }

        return back()->withErrors(['passkey' => $message]);
    }

    /**
     * Log the real cause so a 422 shown to the fan stays diagnosable.
     */
    protected function logFailure(string $stage, Throwable $e): void
    {
        Log::error("Passkey {$stage} failed: ".$e->getMessage(), [
            'exception' => $e::class,
            'file' => $e->getFile().':'.$e->getLine(),
        ]);
    }
}
