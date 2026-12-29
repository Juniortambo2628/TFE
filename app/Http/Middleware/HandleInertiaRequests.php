<?php

namespace App\Http\Middleware;

use App\Models\ContactMessage;
use App\Models\SiteSetting;
use App\Models\User;
use App\Services\StadiumImageService;
use App\Services\TournamentService;
use App\Services\WebPushService;
use App\Support\ActivityBadges;
use App\Support\NextStep;
use App\Support\PublicImages;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $tournamentService = app(TournamentService::class);

        // Use the tournament ID resolved by ResolveTournament middleware
        // (stored in request attributes, respects session + ?tournament= param)
        $tournamentId = $request->attributes->get('tournament_id');

        $user = $request->user();

        // Opening a section reads what its badge was counting — before the
        // counts below are computed, so the badge is already gone on arrival.
        if ($user && $request->isMethod('GET') && ! $request->header('X-Inertia-Partial-Data')) {
            ActivityBadges::clearFor($user, $request->route()?->getName());
        }

        return [
            ...parent::share($request),
            'auth' => [
                // owner | editor | viewer, on the admin's pages only.
                'adminRole' => fn () => $request->routeIs('admin.*') ? $user?->adminRole() : null,
                // Their own record, so with their own details.
                'user' => $user ? (clone $user)->makeVisible(User::PRIVATE) : null,
                // Guest requests short-circuit every notification/message
                // query — no DB round-trips on landing pages. Auth requests
                // still send eagerly, driven by the header dropdown.
                // Sidebar / top-nav badges (Sprint 70), keyed by route name.
                'activityBadges' => fn () => $user ? ActivityBadges::for($user) : [],
                'unreadNotificationsCount' => fn () => $user ? $user->unreadNotifications()->count() : 0,
                'unreadMessagesCount' => fn () => $user
                    ? ($user->is_admin
                        ? $user->receivedMessages()->where('is_read', false)->count()
                            + ContactMessage::where('is_read', false)->count()
                        : $user->receivedMessages()->where('is_read', false)->count())
                    : 0,
                'notifications' => fn () => $user
                    ? $user->notifications()->latest()->take(5)->get()
                    : [],
                'messages' => fn () => $user
                    ? ($user->is_admin
                        ? collect($user->receivedMessages()->with('sender:id,name,avatar')->latest()->take(5)->get())
                            ->merge(ContactMessage::latest()->take(5)->get()->map(function ($m) {
                                return [
                                    'id' => $m->id,
                                    'sender' => ['name' => $m->name],
                                    'body' => $m->message,
                                    'subject' => $m->subject,
                                    'created_at' => $m->created_at,
                                    'is_contact_form' => true,
                                ];
                            }))
                            ->sortByDesc('created_at')
                            ->take(5)
                            ->values()
                        : $user->receivedMessages()->with('sender:id,name,avatar')->latest()->take(5)->get())
                    : [],
            ],
            'assetUrl' => asset(''),
            'partners' => config('partners.links', []),
            // Full tournament payload is cached; list is cached too. Both
            // stay eager because the Hero / TournamentContext consume them
            // on every landing / dashboard render.
            'tournament' => fn () => $tournamentId
                ? $tournamentService->get($tournamentId)
                : $tournamentService->current(),
            // Every tournament, for surfaces that legitimately show the past
            // too (the landing TournamentCompare cards, which deep-link to
            // each tournament's own page).
            'tournament_list' => fn () => $tournamentService->all(),
            // The subset a fan may switch their context to — ongoing and
            // upcoming only (Sprint 53). The switcher reads THIS, not the
            // full list: making a concluded tournament the active context
            // rebuilt every context-aware surface, and its whole venue +
            // stadium-imagery payload, around an event nobody can travel to.
            'tournament_switch_list' => fn () => $tournamentService->switchable(),
            // Normalized venue name => local stadium image url, for the
            // surfaces that resolve imagery by match venue string rather than
            // from the tournament's venue rows (MatchCard, the budget
            // calculator's venue picker). Keeping the alias table server-side
            // and shipping only the resolved map means config/stadiums.php
            // stays the single source of truth — there is no JS copy to drift.
            // A closure, not Inertia::optional — an optional prop is withheld
            // from the initial render, and MatchCard needs this on first paint.
            // It is one short-TTL cache read of a ~60-key map.
            'stadiumImages' => fn () => app(StadiumImageService::class)
                ->lookup($tournamentId ?: $tournamentService->resolveFromRequest($request)),
            // Generated public-page photography (App\Support\PublicImages):
            // hero fallbacks, the closing band and the sign-in photo.
            'publicImages' => fn () => PublicImages::all(),
            // Web push (Nov 2026): the VAPID public key a browser subscribes
            // with. Null when push is not configured, so the toggle hides.
            // The fan's next step for the dashboard side panel (UX plan, Nov
            // 2026), on fan pages only: the same NextStep the dashboard leads
            // with, so the two cannot disagree.
            'nextStep' => fn () => ($request->user() && $request->routeIs('fan.*') && ! $request->user()->is_admin && ! $request->user()->is_partner)
                ? (function () use ($request, $tournamentService, $tournamentId) {
                    $t = $tournamentId ? $tournamentService->get($tournamentId) : $tournamentService->current();

                    return NextStep::forFan($request->user()->id, $t['id'], ($t['status'] ?? '') === 'concluded');
                })()
                : null,
            'webPushKey' => fn () => $request->user() && app(WebPushService::class)->enabled()
                ? config('webpush.public_key') : null,
            'flash' => [
                // New for every message: Inertia keeps an unchanged prop as the
                // same object, so the second "Saved" in a row would not show.
                'id' => $request->session()->hasAny(['success', 'error']) ? Str::random(8) : null,
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
                'two_factor_setup' => $request->session()->get('two_factor_setup'),
                // Shown once, right after they are made.
                'two_factor_recovery_codes' => $request->session()->get('two_factor_recovery_codes'),
                'two_factor_code' => $request->session()->get('two_factor_code'),
                'tournament_refresh_output' => $request->session()->get('tournament_refresh_output'),
                // The id of a just-saved plan that still needs its school
                // group declaration — the Budget Calculator opens the wizard
                // on it (Sprint 62).
                'declare_group' => $request->session()->get('declare_group'),
            ],
            // Only load the full settings map when explicitly requested by
            // an admin page — otherwise every admin nav hit reads the whole
            // site_settings table.
            'adminSettings' => Inertia::optional(fn () => ($user && $user->is_admin)
                ? SiteSetting::all()->pluck('value', 'key')
                : null),
        ];
    }
}
