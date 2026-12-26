<?php

namespace App\Http\Controllers\Fan;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Budget;
use App\Models\FavoriteMatch;
use App\Models\Listing;
use App\Models\PartnerProfile;
use App\Services\FixtureService;
use App\Services\StadiumBowlService;
use App\Traits\ResolvesTournament;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class BudgetController extends Controller
{
    use ResolvesTournament;

    public function __construct(private StadiumBowlService $bowls) {}

    public function index(Request $request)
    {
        $userId = Auth::id();
        $editId = $request->query('id');
        $budgetToEdit = null;

        $tournament = $this->activeTournament();
        $tournamentId = $tournament['id'];
        $isConcluded = $this->isTournamentConcluded($tournament);

        if ($editId) {
            $budgetToEdit = Budget::where('user_id', $userId)
                ->where('id', $editId)
                ->first();
        }

        // Show budgets for the active tournament only — parallel plans for
        // other tournaments are surfaced in Itineraries.
        $savedBudgets = Budget::where('user_id', $userId)
            ->where('tournament_id', $tournamentId)
            ->orderBy('created_at', 'desc')
            ->get();

        // Fixture-derived props (~100 matches + venue/stage/team/country maps)
        // are deferred: Inertia sends the page skeleton immediately and
        // fetches this bundle in a background partial reload. First paint
        // no longer waits on FixtureService (which hits Wikipedia on
        // cold cache).
        $pricing = $tournament['pricing'] ?? [];
        $fixtureBundle = function () use ($tournamentId, $userId, $pricing) {
            $fixtureService = app(FixtureService::class);
            $allFixtures = $fixtureService->getFixtures($tournamentId);

            $favoriteExternalIds = FavoriteMatch::where('user_id', $userId)
                ->where('tournament_id', $tournamentId)
                ->whereNotNull('external_id')
                ->pluck('external_id')
                ->toArray();

            $favoriteFixtures = array_values(array_filter($allFixtures, function ($f) use ($favoriteExternalIds) {
                return in_array($f['id'], $favoriteExternalIds);
            }));

            $venues = collect($allFixtures)->pluck('venue')->filter()->unique()->values()->toArray();
            $stages = collect($allFixtures)->pluck('stage')->filter()->unique()->values()->toArray();
            $groups = collect($allFixtures)->pluck('group')->filter()->unique()->values()->toArray();
            $teams = collect($allFixtures)
                ->pluck('homeTeam')
                ->merge(collect($allFixtures)->pluck('awayTeam'))
                ->filter()
                ->unique()
                ->sort()
                ->values()
                ->toArray();

            $venueCountries = [];
            foreach ($pricing['venue_tiers'] ?? [] as $venue => $data) {
                if (! empty($data['country'])) {
                    $venueCountries[$venue] = $data['country'];
                }
            }

            return [
                'allFixtures' => $allFixtures,
                'userFavorites' => $favoriteFixtures,
                'venues' => $venues,
                'stages' => $stages,
                'groups' => $groups,
                'teams' => $teams,
                'venueCountries' => $venueCountries,
            ];
        };

        // Packages the fan can pick as a starting point — Listing rows
        // of type 'package', active + this tournament only, sorted by
        // featured then display_order.
        $packages = Listing::forTournament($tournamentId)
            ->ofType('package')
            ->active()
            ->with('publisher.partnerProfile') // publisherSummary() N+1 guard
            ->orderByDesc('is_featured')
            ->orderBy('display_order')
            ->orderBy('name')
            ->get()
            ->map(function (Listing $p) {
                return [
                    'id' => $p->id,
                    'name' => $p->name,
                    'description' => $p->description,
                    'hero_image' => $p->hero_image,
                    'base_price' => $p->base_price,
                    'currency' => $p->currency,
                    'included_match_ids' => $p->included_match_ids ?? [],
                    'included_venues' => $p->included_venues ?? [],
                    'nights' => $p->nights,
                    'flight_class' => $p->flight_class,
                    'accommodation_level' => $p->accommodation_level,
                    'capacity' => $p->capacity,
                    'sold_count' => $p->sold_count,
                    'seats_left' => $p->seats_left,
                    'availability_pct' => $p->availability_pct,
                    'is_sold_out' => $p->is_sold_out,
                    'is_featured' => $p->is_featured,
                    'publisher' => $p->publisherSummary(),
                ];
            });

        // Sprint 14 — finance partners the fan can use to finance
        // whichever budget they build. Only public + verified partners
        // whose partner_type is finance_partner. Empty list is fine —
        // the CTA just doesn't render.
        $financePartners = PartnerProfile::query()
            ->public()
            ->whereHas('user', fn ($u) => $u
                ->where('is_partner', true)
                ->where('partner_type', 'finance_partner'))
            ->with('user')
            ->get()
            ->map(fn ($p) => [
                'id' => $p->user_id,
                'slug' => $p->slug,
                'display_name' => $p->display_name,
                'tagline' => $p->tagline,
                'logo_url' => $p->logo_url,
                'theme_accent' => $p->theme_accent,
                'verified' => $p->user->verification_status === 'verified',
            ])
            ->values();

        return Inertia::render('Fan/BudgetCalculator', [
            // Institution accounts declare their travelling party from here
            // the moment a plan is saved, so the wizard needs the defaults
            // (Sprint 62). Null for an individual — the prompt never fires.
            'institution' => Auth::user()->institutionPayload(),
            'savedBudgets' => $savedBudgets,
            'budgetToEdit' => $budgetToEdit,
            'isConcluded' => $isConcluded,
            'tournamentId' => $tournamentId,
            'tournamentPricing' => $pricing,
            'packages' => $packages,
            'financePartners' => $financePartners,
            // The public "Plan my trip" estimate, carried through sign-in
            // (Sprint 64). Pulled, so it shows once and then gets out of the way.
            'plannerEstimate' => $request->session()->pull('planner.estimate'),
            // Defer the heavy fixture bundle — page renders immediately,
            // Inertia fetches this in a background partial reload.
            'fixtureBundle' => Inertia::defer($fixtureBundle),

            // Every catalogued venue as a bowl payload. Deferred for the same
            // reason as the fixtures: the seat map sits well down the results
            // step, so it must not hold up first paint. Sending all of them
            // means switching venue inside the map costs no request, and which
            // venues the fan will pick is not knowable here anyway.
            'venueBowls' => Inertia::defer(fn () => $this->bowls->forTournament($tournamentId)),
        ]);
    }

    public function itineraries()
    {
        $userId = Auth::id();

        // Itineraries lists every plan across every tournament the user has
        // touched — helpful for the multi-tournament planner.
        $itineraries = Budget::where('user_id', $userId)
            ->with(['schoolDeclaration', 'listing.publisher.partnerProfile'])
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($budget) {
                $tournamentConfig = $budget->tournament_id
                    ? config("tournaments.tournaments.{$budget->tournament_id}")
                    : null;

                return [
                    'id' => $budget->id,
                    'name' => $budget->name,
                    'reference_id' => $budget->reference_id,
                    'created_at' => $budget->created_at->format('M j, Y'),
                    'total_cost' => $budget->total_cost,
                    'currency' => $budget->currency ?: 'USD',
                    // Sprint 66 — say who the plan is waiting on, or what to do.
                    'next_step' => $this->nextStepFor($budget),
                    'partner_cost' => $budget->partner_cost,
                    'document_url' => $budget->documentUrl(),
                    'status' => $budget->partner_status,
                    'is_active' => $budget->is_active,
                    'match_count' => count($budget->match_ids ?? []),
                    'accommodation' => $budget->accommodation_level,
                    'flight' => $budget->flight_class,
                    'tournament_id' => $budget->tournament_id,
                    'tournament_name' => $tournamentConfig['short_name'] ?? $tournamentConfig['name'] ?? null,
                    // Null for the ordinary case — one fan planning their own
                    // trip. The itinerary card reads that absence as "not a
                    // school group", never as missing data.
                    'school_group' => $budget->schoolDeclaration?->toPayload(),
                ];
            });

        return Inertia::render('Fan/Itineraries', [
            'itineraries' => $itineraries,
        ]);
    }

    public function confirm(Request $request, Budget $budget)
    {
        if ($budget->user_id !== Auth::id()) {
            abort(403);
        }

        if (! in_array($budget->partner_status, ['approved', 'modified'])) {
            return back()->with('error', 'Only approved or modified budgets can be confirmed.');
        }

        // Package-backed budgets: refuse to confirm if the listing sold out
        // between when the fan built the plan and when they confirmed it,
        // and bump sold_count on success so capacity signals stay accurate.
        $listing = $budget->listing_id ? Listing::find($budget->listing_id) : null;
        if ($listing && $listing->is_sold_out) {
            return back()->with('error', 'Sorry — this package sold out while you were reviewing. Rebuild your itinerary as a custom plan or pick another package.');
        }

        // Create the booking scoped to the same tournament + listing as the budget.
        $booking = Booking::create([
            'user_id' => $budget->user_id,
            'tournament_id' => $budget->tournament_id,
            'listing_id' => $budget->listing_id,
            'package_name' => $budget->name,
            'package_type' => $listing ? $listing->name : 'Custom Itinerary',
            'status' => 'pending_payment',
            'total_amount' => $budget->partner_cost > 0 ? $budget->partner_cost : $budget->total_cost,
            // Sprint 29 — carry the currency the fan built the plan in
            // so Journey + Wallet render the same amount they confirmed.
            'currency' => $budget->currency ?? 'USD',
            'amount_paid' => 0,
            'booking_date' => now(),
            'expires_at' => now()->addHours(48),
            'flight_info' => $budget->flight_class,
            'accommodation' => $budget->accommodation_level,
            'matches' => $budget->match_ids,
        ]);

        if ($listing) {
            // Atomic increment — safe under concurrent confirmations.
            $listing->increment('sold_count');
        }

        Budget::where('user_id', $budget->user_id)
            ->where('tournament_id', $budget->tournament_id)
            ->update(['is_active' => false]);

        $budget->update([
            'partner_status' => 'confirmed',
            'is_active' => false,
        ]);

        // Straight to the booking, where the Pay button is (Sprint 65).
        return redirect()->route('fan.bookings.show', $booking)->with('success', 'Itinerary confirmed! Complete payment to secure it.');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'id' => 'nullable|exists:budgets,id',
            'name' => 'nullable|string|max:255',
            'total_cost' => 'required|numeric',
            // Sprint 28 — 3-letter ISO code (defaults to USD if omitted so
            // older client bundles keep working). Whitelist is small on
            // purpose: adding a currency means adding a display rate too.
            'currency' => 'nullable|string|in:USD,EUR,GBP,KES,ZAR,NGN,XOF',
            // present, not required: `required` rejects [], and a plan priced
            // before picking matches (the planner's "explore" path) has none.
            'match_ids' => 'present|array',
            'accommodation_level' => 'required|string',
            'flight_class' => 'required|string',
            'breakdown' => 'required|array',
            'nights' => 'nullable|integer',
            'tournament_id' => 'nullable|string',
            // Optional — set when the fan started from a prepacked listing.
            // The budget carries the FK so we know its origin even if the
            // fan later customizes ticket count or class. Accepts either
            // `listing_id` (new) or `package_id` (legacy fan payload).
            'listing_id' => 'nullable|exists:listings,id',
            'package_id' => 'nullable|exists:listings,id',
        ]);

        $user = Auth::user();
        $tournamentId = $validated['tournament_id'] ?? $this->activeTournamentId();
        $listingId = $validated['listing_id'] ?? $validated['package_id'] ?? null;

        if (isset($validated['id'])) {
            $budget = Budget::where('user_id', $user->id)->findOrFail($validated['id']);
            $budget->update([
                'name' => $validated['name'] ?? $budget->name,
                'total_cost' => $validated['total_cost'],
                'currency' => $validated['currency'] ?? $budget->currency ?? 'USD',
                'match_ids' => $validated['match_ids'],
                'accommodation_level' => $validated['accommodation_level'],
                'flight_class' => $validated['flight_class'],
                'breakdown' => $validated['breakdown'],
                'nights' => $validated['nights'] ?? $budget->nights,
                'tournament_id' => $tournamentId,
                'listing_id' => $listingId ?? $budget->listing_id,
                'is_active' => true,
            ]);

            // Deactivate only budgets for this tournament — the user may still
            // have an active plan for another tournament they're also planning.
            Budget::where('user_id', $user->id)
                ->where('tournament_id', $tournamentId)
                ->where('id', '!=', $budget->id)
                ->update(['is_active' => false]);

            return $this->savedResponse($budget, 'Itinerary updated successfully!');
        }

        Budget::where('user_id', $user->id)
            ->where('tournament_id', $tournamentId)
            ->update(['is_active' => false]);

        $budget = Budget::create([
            'user_id' => $user->id,
            'tournament_id' => $tournamentId,
            'listing_id' => $listingId,
            'name' => $validated['name'] ?? 'My Tournament Trip',
            'total_cost' => $validated['total_cost'],
            'currency' => $validated['currency'] ?? 'USD',
            'match_ids' => $validated['match_ids'],
            'accommodation_level' => $validated['accommodation_level'],
            'flight_class' => $validated['flight_class'],
            'breakdown' => $validated['breakdown'],
            'nights' => $validated['nights'] ?? 7,
            'is_active' => true,
        ]);

        return $this->savedResponse($budget, 'Itinerary saved successfully!');
    }

    /**
     * A plan reaches a partner's Convert queue the moment it is saved against
     * their listing, so an institution that declares its group AFTERWARDS
     * leaves a window in which the partner reads the brief with no minors
     * flag on it. That window is the one thing the declaration exists to
     * close, so the calculator asks at save time (Sprint 62).
     *
     * Flashed, not forced: the plan is saved either way. Refusing to save a
     * trip until a declaration is filled in would lose the fan's work over a
     * form they may need to go and get numbers for.
     */
    private function savedResponse(Budget $budget, string $message)
    {
        $response = back()->with('success', $message);

        if (Auth::user()?->isInstitution() && ! $budget->schoolDeclaration()->exists()) {
            $response->with('declare_group', $budget->id);
        }

        return $response;
    }

    public function getActive()
    {
        // Active budget is scoped to the currently active tournament so
        // the Fan Dashboard always reflects the tournament in view.
        $budget = Budget::where('user_id', Auth::id())
            ->where('tournament_id', $this->activeTournamentId())
            ->where('is_active', true)
            ->first();

        return response()->json(['success' => true, 'data' => $budget]);
    }

    public function destroy(Budget $budget)
    {
        if ($budget->user_id !== Auth::id()) {
            abort(403);
        }

        $budget->delete();

        return back()->with('success', 'Itinerary deleted.');
    }

    /**
     * One plain sentence for a plan card (Sprint 66). "Pending" alone did not
     * say whether a partner had the plan, or whether the fan had to act.
     */
    private function nextStepFor(Budget $budget): string
    {
        $partner = $budget->listing?->publisherSummary()['display_name'] ?? null;

        return match ($budget->partner_status) {
            'approved' => ($partner ?: 'Your partner').' quoted this trip — accept it to book and pay.',
            'modified' => ($partner ?: 'Your partner').' suggested changes — review the new quote, then accept to book.',
            'rejected' => ($partner ?: 'The partner').' could not take this trip. Pick another package to get a new quote.',
            'confirmed' => 'Booked. Payment and trip details are on the booking page.',
            default => $partner
                ? "Waiting on {$partner}'s quote. You'll get a notification when it arrives."
                : 'Not sent to a partner yet — pick a package in the planner to get a quote.',
        };
    }
}
