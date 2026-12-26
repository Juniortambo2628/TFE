<?php

namespace App\Http\Controllers\WebAuthn;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Laravel\Passkeys\Actions\GenerateRegistrationOptions;
use Laravel\Passkeys\Actions\StorePasskey;
use Laravel\Passkeys\Http\Requests\PasskeyRegistrationRequest;
use Laravel\Passkeys\Support\WebAuthn;
use Throwable;

class WebAuthnRegisterController
{
    /**
     * Returns a challenge to be verified by the user device.
     */
    public function options(Request $request, GenerateRegistrationOptions $generate): JsonResponse
    {
        $options = $generate($request->user());
        $request->session()->put('passkey.registration_options', WebAuthn::toJson($options));

        return response()->json(WebAuthn::toBrowserArray($options));
    }

    /**
     * Registers a device for further WebAuthn authentication.
     */
    public function register(PasskeyRegistrationRequest $request, StorePasskey $store): RedirectResponse
    {
        try {
            $store($request->user(), $request->string('name')->toString(), $request->credential(), $request->registrationOptions());
        } catch (Throwable $e) {
            if (! $e instanceof ValidationException) {
                Log::error('Passkey registration failed: '.$e->getMessage(), ['exception' => $e::class]);
            }

            return back()->withErrors(['passkey' => 'That passkey could not be added. Please try again.']);
        }

        return back()->with('success', 'Passkey registered successfully');
    }

    /**
     * Removes a registered passkey.
     */
    public function destroy(Request $request, string $id): RedirectResponse
    {
        $request->user()->passkeys()->whereKey($id)->delete();

        return back()->with('success', 'Passkey removed successfully');
    }
}
