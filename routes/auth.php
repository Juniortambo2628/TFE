<?php

use App\Http\Controllers\Auth\AuthenticatedSessionController;
use App\Http\Controllers\Auth\CompleteProfileController;
use App\Http\Controllers\Auth\ConfirmablePasswordController;
use App\Http\Controllers\Auth\EmailVerificationNotificationController;
use App\Http\Controllers\Auth\EmailVerificationPromptController;
use App\Http\Controllers\Auth\NewPasswordController;
use App\Http\Controllers\Auth\PasswordController;
use App\Http\Controllers\Auth\PasswordResetLinkController;
use App\Http\Controllers\Auth\RegisteredInstitutionController;
use App\Http\Controllers\Auth\RegisteredUserController;
use App\Http\Controllers\Auth\SocialAuthController;
use App\Http\Controllers\Auth\TwoFactorChallengeController;
use App\Http\Controllers\Auth\VerifyEmailController;
use App\Http\Controllers\WebAuthn\WebAuthnConfirmController;
use App\Http\Controllers\WebAuthn\WebAuthnLoginController;
use App\Http\Controllers\WebAuthn\WebAuthnRegisterController;
use Illuminate\Support\Facades\Route;

Route::middleware('guest')->group(function () {
    Route::get('register', [RegisteredUserController::class, 'create'])
        ->name('register');

    Route::post('register', [RegisteredUserController::class, 'store'])
        ->middleware('throttle:20,1,register');

    // Institutions sign up through their own form (Sprint 62) — the
    // questions are different, not merely more numerous.
    Route::get('register/institution', [RegisteredInstitutionController::class, 'create'])
        ->name('register.institution');
    Route::post('register/institution', [RegisteredInstitutionController::class, 'store'])
        ->middleware('throttle:20,1,register-institution');
    Route::post('check-email', [RegisteredUserController::class, 'checkEmail'])
        ->middleware('throttle:30,1,check-email')->name('check-email');

    Route::get('login', [AuthenticatedSessionController::class, 'create'])
        ->name('login');

    Route::post('login', [AuthenticatedSessionController::class, 'store']);

    Route::get('two-factor-challenge', [TwoFactorChallengeController::class, 'create'])
        ->name('login.two-factor');

    Route::post('two-factor-challenge', [TwoFactorChallengeController::class, 'store']);

    // WebAuthn Routes
    Route::get('webauthn/login', [WebAuthnLoginController::class, 'options'])
        ->name('webauthn.login.options');
    Route::post('webauthn/login', [WebAuthnLoginController::class, 'login'])
        ->middleware('throttle:20,1,passkey-login')->name('webauthn.login');

    Route::get('forgot-password', [PasswordResetLinkController::class, 'create'])
        ->name('password.request');

    Route::post('forgot-password', [PasswordResetLinkController::class, 'store'])
        ->middleware('throttle:10,1,forgot-password')->name('password.email');

    Route::get('reset-password/{token}', [NewPasswordController::class, 'create'])
        ->name('password.reset');

    Route::post('reset-password', [NewPasswordController::class, 'store'])
        ->middleware('throttle:10,1,reset-password')->name('password.store');

    // Social Authentication
    Route::get('/auth/{provider}', [SocialAuthController::class, 'redirect'])->name('social.redirect');
    Route::get('/auth/{provider}/callback', [SocialAuthController::class, 'callback'])->name('social.callback');
});

Route::middleware('auth')->group(function () {
    // Profile Completion
    Route::get('register/complete', [CompleteProfileController::class, 'create'])->name('register.complete');
    Route::post('register/complete', [CompleteProfileController::class, 'store'])->name('register.complete.store');

    Route::get('verify-email', EmailVerificationPromptController::class)
        ->name('verification.notice');

    Route::get('verify-email/{id}/{hash}', VerifyEmailController::class)
        ->middleware(['signed', 'throttle:6,1,verify-email'])
        ->name('verification.verify');

    Route::post('email/verification-notification', [EmailVerificationNotificationController::class, 'store'])
        ->middleware('throttle:6,1,verify-email-send')
        ->name('verification.send');

    Route::get('confirm-password', [ConfirmablePasswordController::class, 'show'])
        ->name('password.confirm');

    Route::post('confirm-password', [ConfirmablePasswordController::class, 'store']);

    // Sprint 68 — confirm with a passkey instead (Google / passkey-only fans
    // have no password to type).
    Route::get('confirm-passkey/options', [WebAuthnConfirmController::class, 'options'])
        ->name('passkey.confirm.options');
    Route::post('confirm-passkey', [WebAuthnConfirmController::class, 'confirm'])
        ->middleware('throttle:10,1,passkey-confirm')->name('passkey.confirm');

    Route::put('password', [PasswordController::class, 'update'])->name('password.update');

    Route::post('logout', [AuthenticatedSessionController::class, 'destroy'])
        ->name('logout');

    // WebAuthn Registration Routes
    Route::get('webauthn/register', [WebAuthnRegisterController::class, 'options'])
        ->name('webauthn.register.options');
    Route::post('webauthn/register', [WebAuthnRegisterController::class, 'register'])
        ->name('webauthn.register');
    Route::delete('webauthn/register/{id}', [WebAuthnRegisterController::class, 'destroy'])
        ->name('webauthn.register.destroy');
});
