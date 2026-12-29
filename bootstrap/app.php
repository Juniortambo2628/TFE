<?php

use App\AdminTeam\EnsureAdminMay;
use App\Http\Middleware\EnsureUserIsInstitution;
use App\Http\Middleware\ForgetShadowedCookies;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\IsAdmin;
use App\Http\Middleware\IsPartner;
use App\Http\Middleware\ReadOnlySession;
use App\Http\Middleware\RequireFreshPassword;
use App\Http\Middleware\ResolveTournament;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Okjt\Kit\Http\Middleware\SecurityHeaders;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // First, so it can start the session read-only for background pings.
        $middleware->web(prepend: [ReadOnlySession::class]);

        $middleware->web(append: [
            // Clears session/CSRF cookies left on the parent domain by the
            // cPanel deploy, which otherwise shadow ours and 419 every login.
            ForgetShadowedCookies::class,
            ResolveTournament::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);

        $middleware->web(append: [
            HandleInertiaRequests::class,
        ]);

        // Security headers on every response, from the OKJT kit
        // (config/okjt.php → security_headers). The content-security policy
        // is report-only until it has been checked against real traffic.
        $middleware->append(SecurityHeaders::class);

        $middleware->alias([
            'is_admin' => IsAdmin::class,
            'admin_team' => EnsureAdminMay::class,
            'is_partner' => IsPartner::class,
            'is_institution' => EnsureUserIsInstitution::class,
            'savings.reauth' => RequireFreshPassword::class,
        ]);

        // Sprint 44 — analytics is a fire-and-forget metric write that
        // holds no session state and no secret, so it stays off the CSRF
        // check to avoid drowning the console in 419s from long-open tabs.
        // SerpAPI proxy endpoints stay CSRF-protected: they burn a paid
        // upstream quota and are worth defending from cross-origin fires.
        $middleware->preventRequestForgery(except: [
            'analytics/track',
            // sendBeacon cannot carry the CSRF header; the endpoint only
            // writes a size-capped, throttled log line (Sprint 69).
            'client-errors',
            // Safaricom's STK result arrives server-to-server with no
            // session and no CSRF header (Nov 2026).
            'mpesa/callback',
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Never echo secrets back into the session on a validation error
        // (Sprint 68): one-time codes and passwords, plus the defaults.
        $exceptions->dontFlash(['current_password', 'password', 'password_confirmation', 'code', 'recovery_code']);
    })->create();
