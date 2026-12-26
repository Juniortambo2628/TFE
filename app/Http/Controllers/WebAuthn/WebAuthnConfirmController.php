<?php

namespace App\Http\Controllers\WebAuthn;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Laravel\Passkeys\Actions\GenerateVerificationOptions;
use Laravel\Passkeys\Actions\VerifyPasskey;
use Laravel\Passkeys\Http\Requests\PasskeyVerificationRequest;
use Laravel\Passkeys\Support\WebAuthn;
use Throwable;

/**
 * "Confirm it's you" with a passkey instead of a password (Sprint 68).
 *
 * The savings pages sit behind a fresh password check, but a fan who signed
 * up with Google or only ever used passkeys has no password they know — they
 * were locked out of their own savings view. A passkey assertion by the SAME
 * signed-in user stamps the same `auth.password_confirmed_at` the password
 * flow does.
 */
class WebAuthnConfirmController
{
    public function options(Request $request, GenerateVerificationOptions $generate): JsonResponse
    {
        // Challenge for THIS user's passkeys only.
        $options = $generate($request->user());
        $request->session()->put('passkey.verification_options', WebAuthn::toJson($options));

        return response()->json(WebAuthn::toBrowserArray($options));
    }

    public function confirm(PasskeyVerificationRequest $request, VerifyPasskey $verify): RedirectResponse
    {
        try {
            // Given the signed-in user, this refuses anybody else's passkey,
            // and it never changes who is signed in.
            $verify($request->credential(), $request->verificationOptions(), $request->user());
        } catch (Throwable $e) {
            if (! $e instanceof ValidationException) {
                Log::warning('Passkey confirm failed: '.$e->getMessage(), ['exception' => $e::class]);
            }

            return back()->withErrors(['passkey' => 'That passkey could not confirm this account. Try again or use your password.']);
        }

        $request->session()->put('auth.password_confirmed_at', time());

        return redirect()->intended(route('fan.dashboard', absolute: false));
    }
}
