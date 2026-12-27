<?php

namespace App\Http\Controllers\Partner;

use App\Http\Controllers\Controller;
use App\Models\Budget;
use App\Models\Listing;
use App\Models\LoanApplication;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Measure tab — per-partner analytics. Same tile shape as the admin
 * analytics page, but every metric is scoped to
 * the logged-in partner: their listings, their budget queue, their
 * revenue. Partners who haven't published a listing yet see the same
 * page against an empty set with an explicit "publish your first listing"
 * empty state.
 */
class AnalyticsController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        if ($user->partner_type === 'finance_partner') {
            return $this->indexFinance($user);
        }

        if ($user->partner_type === 'ticketing_partner') {
            return $this->indexTicketing($user);
        }

        $listings = Listing::query()
            ->publishedBy(User::class, $user->id)
            ->get();

        $listingIds = $listings->pluck('id')->all();

        // The same queue as Partner → Requests, so the two agree.
        $budgets = Budget::query()->inPartnerQueue($user->id)->get();

        $approved = $budgets->where('partner_status', 'approved');
        $pending = $budgets->whereIn('partner_status', ['pending', 'modified']);

        // Turnaround: hours from budget created_at → updated_at for
        // approved rows. Rough but honest — a real quote-timestamp column
        // is a future refinement.
        $turnaroundHours = $approved
            ->map(fn ($b) => optional($b->updated_at)->diffInHours($b->created_at))
            ->filter()
            ->avg();

        $revenue = collect(Budget::quotedByCurrency($approved))
            ->map(fn ($sum, $currency) => ($currency === 'USD' ? '$' : $currency.' ').number_format($sum))
            ->implode(' + ') ?: '$0';

        $tiles = [
            [
                'label' => 'Listings published',
                'value' => $listings->where('moderation_status', 'approved')->count(),
                'sub' => $listings->where('is_active', true)->count().' showing to fans',
                'accent' => 'blue',
                'icon' => 'fa-tags',
            ],
            [
                'label' => 'Waiting for you',
                'value' => $pending->count(),
                'sub' => $approved->count().' approved · '.$budgets->where('partner_status', 'rejected')->count().' declined',
                'accent' => 'amber',
                'icon' => 'fa-inbox',
            ],
            [
                'label' => 'Approved quotes',
                'value' => $revenue,
                'sub' => 'What fans agreed to pay you',
                'accent' => 'green',
                'icon' => 'fa-coins',
            ],
            [
                'label' => 'Time to quote',
                'value' => $turnaroundHours ? round($turnaroundHours).'h' : '—',
                'sub' => 'On average',
                'accent' => 'purple',
                'icon' => 'fa-stopwatch',
            ],
            [
                'label' => 'Places sold',
                'value' => (int) $listings->sum('sold_count'),
                'sub' => 'Across all listings',
                'accent' => 'blue',
                'icon' => 'fa-chair',
            ],
            [
                'label' => 'Sold of capacity',
                'value' => $this->sellThrough($listings).'%',
                'sub' => 'Listings with a limit',
                'accent' => 'green',
                'icon' => 'fa-chart-line',
            ],
        ];

        return Inertia::render('Partner/Analytics', [
            'tiles' => $tiles,
            'has_listings' => ! empty($listingIds),
        ]);
    }

    /**
     * Finance-partner Measure tab: loan volume, approval rate, avg
     * disbursement, avg interest. Reads the same tile shape so the page
     * component doesn't need a separate branch.
     */
    protected function indexFinance(User $user): Response
    {
        $base = LoanApplication::query()->forPartner($user->id);
        $total = (clone $base)->count();
        $approved = (clone $base)->where('status', 'APPROVED');
        $approvedCount = (clone $approved)->count();
        $disbursed = (clone $approved)->sum('amount');
        $avgRate = (clone $approved)->avg('interest_rate');
        $avgAmount = (clone $approved)->avg('amount');
        $approvalPct = $total > 0 ? (int) round(($approvedCount / $total) * 100) : 0;

        $tiles = [
            [
                'label' => 'Applications',
                'value' => $total,
                'sub' => $approvedCount.' approved',
                'accent' => 'blue',
                'icon' => 'fa-file-invoice-dollar',
            ],
            [
                'label' => 'Lent',
                'value' => '$'.number_format((float) $disbursed),
                'sub' => 'Across approved loans',
                'accent' => 'green',
                'icon' => 'fa-coins',
            ],
            [
                'label' => 'Approval rate',
                'value' => $approvalPct.'%',
                'sub' => 'Of all applications',
                'accent' => 'amber',
                'icon' => 'fa-check-circle',
            ],
            [
                'label' => 'Average loan',
                'value' => $avgAmount ? '$'.number_format((float) $avgAmount) : '—',
                'sub' => 'Per approved application',
                'accent' => 'purple',
                'icon' => 'fa-hand-holding-usd',
            ],
            [
                'label' => 'Average interest',
                'value' => $avgRate ? number_format((float) $avgRate, 2).'%' : '—',
                'sub' => 'Approved loans',
                'accent' => 'blue',
                'icon' => 'fa-percent',
            ],
            [
                'label' => 'Waiting for you',
                'value' => (clone $base)->where('status', 'PENDING')->count(),
                'sub' => 'No decision yet',
                'accent' => 'amber',
                'icon' => 'fa-inbox',
            ],
        ];

        return Inertia::render('Partner/Analytics', [
            'tiles' => $tiles,
            'has_listings' => $total > 0,
            'variant' => 'finance',
        ]);
    }

    /**
     * A ticketing partner's sales, from the same figures as their Tickets
     * page. They publish fixtures, not listings, so the default tiles were
     * all zero and told them to publish a listing.
     */
    private function indexTicketing(User $user): Response
    {
        $stats = app(TicketController::class)->statsFor($user->id);

        return Inertia::render('Partner/Analytics', [
            'tiles' => [
                ['label' => 'Seats sold', 'value' => number_format($stats['seats_sold']), 'sub' => 'Bought through TFE', 'icon' => 'fa-ticket-alt'],
                ['label' => 'Orders', 'value' => number_format($stats['orders']), 'sub' => 'Paid orders', 'icon' => 'fa-receipt'],
                ['label' => 'Revenue', 'value' => '$'.number_format((float) $stats['revenue'], 2), 'sub' => 'From paid orders', 'icon' => 'fa-coins'],
                ['label' => 'Sell-through', 'value' => $stats['sellthrough'].'%', 'sub' => 'Of all seats, however sold', 'icon' => 'fa-chart-line'],
            ],
            'has_listings' => $stats['listings'] > 0,
            'variant' => 'ticketing',
        ]);
    }

    private function sellThrough($listings): int
    {
        $withCapacity = $listings->filter(fn ($l) => $l->capacity > 0);
        if ($withCapacity->isEmpty()) {
            return 0;
        }
        $sold = $withCapacity->sum('sold_count');
        $cap = $withCapacity->sum('capacity');

        return $cap > 0 ? (int) round(($sold / $cap) * 100) : 0;
    }
}
