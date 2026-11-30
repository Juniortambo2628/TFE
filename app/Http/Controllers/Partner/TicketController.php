<?php

namespace App\Http\Controllers\Partner;

use App\Http\Controllers\Controller;
use App\Models\Ticket;
use App\Models\TicketPurchase;
use App\Support\TicketSeatLabel;
use Illuminate\Http\Request;
use Inertia\Inertia;

class TicketController extends Controller
{
    public function index(Request $request)
    {
        $partnerId = $request->user()->id;

        $tickets = Ticket::query()
            ->where('partner_id', $partnerId)
            ->orderBy('kickoff_at')
            ->get()
            ->map(fn (Ticket $t) => $this->format($t))
            ->all();

        $stats = self::statsFor($partnerId);

        return Inertia::render('Partner/Tickets', [
            'tickets' => $tickets,
            'stats' => $stats,
        ]);
    }

    /**
     * A ticketing partner's headline numbers.
     *
     * Public + static because the partner dashboard shows the same figures
     * (Sprint 56) and two copies of "what does sold mean" would drift on the
     * first change — `seats_sold` counts seats bought THROUGH TFE while
     * `sellthrough` is measured against each fixture's own `sold` column,
     * which also carries sales made before the fixture was listed here.
     *
     * @return array{seats_sold:int, orders:int, revenue:float, sellthrough:int, listings:int}
     */
    public static function statsFor(int $partnerId): array
    {
        $tickets = Ticket::query()->where('partner_id', $partnerId)->get();
        // Paid orders only: a seat held while a fan pays is not a sale.
        $sales = TicketPurchase::query()
            ->paid()
            ->whereHas('ticket', fn ($q) => $q->where('partner_id', $partnerId))
            ->get();

        return [
            'seats_sold' => (int) $sales->sum('quantity'),
            'orders' => $sales->count(),
            'revenue' => round((float) $sales->sum('total'), 2),
            'sellthrough' => $tickets->isNotEmpty() ? (int) round($tickets->avg('sold_pct')) : 0,
            'listings' => $tickets->count(),
        ];
    }

    public function sales(Request $request)
    {
        $partnerId = $request->user()->id;

        $sales = TicketPurchase::query()
            ->with('ticket', 'user', 'seats')
            ->whereHas('ticket', fn ($q) => $q->where('partner_id', $partnerId))
            // A released hold was never a sale; a pending one and a refund
            // due are shown with their status.
            ->where('status', '!=', TicketPurchase::EXPIRED)
            ->orderByDesc('created_at')
            ->get()
            ->map(function (TicketPurchase $p) {
                return [
                    'id' => $p->id,
                    'reference' => $p->reference,
                    'quantity' => $p->quantity,
                    'total' => (float) $p->total,
                    'currency' => $p->currency,
                    'status' => $p->status,
                    'paid_with' => $p->paid_with,
                    'created_at' => $p->created_at,
                    'user' => $p->user ? ['name' => $p->user->name, 'email' => $p->user->email] : null,
                    // What was bought: a whole box, or seats in the stands.
                    'item' => $this->itemFor($p),
                    'match' => $p->ticket ? $p->ticket->home_team.' vs '.$p->ticket->away_team : null,
                    'venue' => $p->ticket->venue_name ?? null,
                ];
            })
            ->all();

        return Inertia::render('Partner/TicketSales', [
            'sales' => $sales,
        ]);
    }

    /**
     * "Skybox 6 · whole box", or "VIP · Block 110 · Row 3 · Seats 1–2". Built
     * from the receipt snapshots, so it still reads right after the box or
     * block itself is gone.
     */
    private function itemFor(TicketPurchase $p): ?string
    {
        if ($p->box_name) {
            return $p->box_name.' · whole box';
        }

        $parts = array_filter([
            $p->tier_name,
            $p->block_code ? 'Block '.$p->block_code : null,
            TicketSeatLabel::for($p->seats),
        ]);

        return $parts ? implode(' · ', $parts) : null;
    }

    private function format(Ticket $t): array
    {
        return [
            'id' => $t->id,
            'tournament_id' => $t->tournament_id,
            'home_team' => $t->home_team,
            'away_team' => $t->away_team,
            'stage' => $t->stage,
            'kickoff_at' => $t->kickoff_at,
            'venue_name' => $t->venue_name,
            'venue_city' => $t->venue_city,
            'venue_capacity' => $t->venue_capacity,
            'price' => (float) $t->price,
            'currency' => $t->currency,
            'capacity' => $t->capacity,
            'sold' => $t->sold,
            'remaining' => $t->remaining,
            'sold_pct' => $t->sold_pct,
            'is_active' => $t->is_active,
            'hero_image' => $t->coverImage(),
        ];
    }
}
