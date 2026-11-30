<?php

namespace App\Http\Controllers\Fan;

use App\Exceptions\SeatsUnavailable;
use App\Http\Controllers\Controller;
use App\Models\PartnerProfile;
use App\Models\Ticket;
use App\Models\TicketBlock;
use App\Models\TicketPurchase;
use App\Models\User;
use App\Services\StadiumBowlService;
use App\Services\TicketCheckout;
use App\Support\TicketSeatLabel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;

class TicketController extends Controller
{
    public function __construct(
        private StadiumBowlService $bowls,
        private TicketCheckout $checkout,
    ) {}

    public function index(Request $request)
    {
        $tournamentId = session('active_tournament_id', config('tournaments.default'));

        // Unpaid holds past their time give their seats back before the
        // map is drawn, so it never shows seats nobody is paying for.
        TicketPurchase::releaseLapsed();

        $tickets = Ticket::query()
            ->active()
            ->forTournament($tournamentId)
            ->with(['tiers.blocks', 'boxes'])
            ->orderBy('kickoff_at')
            ->get()
            ->map(fn (Ticket $t) => $this->format($t));

        return Inertia::render('Fan/Tickets/Index', [
            'tickets' => $tickets,
            'purchases' => $this->userPurchases($request->user()->id),
        ]);
    }

    public function store(Request $request, Ticket $ticket)
    {
        $data = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:10'],
            // Required where the fixture has tiers, which is every fixture
            // seeded or created since tiered inventory landed. Left optional
            // so a legacy untiered row stays purchasable.
            'ticket_tier_id' => [
                $ticket->tiers()->exists() ? 'required_without:ticket_box_id' : 'nullable',
                'nullable',
                'integer',
            ],
            // A hospitality box, bought whole. Scoped to this fixture below.
            'ticket_box_id' => ['nullable', 'integer'],
            // Optional: without one the server picks the best block. Its
            // ownership is checked against the tier below, never trusted.
            'ticket_block_id' => ['nullable', 'integer'],
            // The seat price the dialog showed the fan. Never used to SET the
            // price (that comes from the block or tier); only to refuse a
            // charge above it, e.g. when best available has to move the order
            // to a dearer stand because the cheap seats have just gone.
            'quoted_unit_price' => ['nullable', 'numeric', 'min:0'],
            // Seats the fan picked, as "row:number". Optional: without them
            // the server seats the order together where it can. Only with a
            // block, and checked against that block's grid and taken seats.
            'seats' => ['nullable', 'array', 'max:10'],
            'seats.*' => ['string', 'regex:/^\d{1,4}:\d{1,4}$/', 'distinct'],
            'paid_with' => ['nullable', 'string', 'in:card,virtual_card,mpesa'],
            // The Safaricom number for an M-Pesa prompt.
            'phone' => ['nullable', 'string', 'max:25'],
        ]);

        abort_if(! $ticket->is_active, 404);

        // Checked BEFORE seats are held: a hold nobody can pay for would
        // only keep the seats from other fans for ten minutes.
        $method = $data['paid_with'] ?? 'card';
        $methods = $this->checkout->methods($ticket->currency ?: 'USD', (float) $ticket->price);

        if (! $methods) {
            return back()->withErrors(['paid_with' => 'Online payment is not available for this match yet.']);
        }

        if (! in_array($method, $methods, true)) {
            return back()->withErrors(['paid_with' => 'That way to pay is not available for this match. Choose another.']);
        }

        TicketPurchase::releaseLapsed($ticket->id);

        if (! empty($data['ticket_box_id'])) {
            return $this->pay(DB::transaction(fn () => $this->buyBox($request, $ticket, $data)), $method, $data);
        }

        $chosen = null;

        if (! empty($data['seats'])) {
            if (empty($data['ticket_block_id'])) {
                return back()->withErrors(['seats' => 'Pick a block before picking seats.']);
            }

            $chosen = array_map(fn ($s) => array_map('intval', explode(':', $s)), $data['seats']);
        }

        try {
            $held = DB::transaction(fn () => $this->buy($request, $ticket, $data, $chosen));
        } catch (SeatsUnavailable $e) {
            // Thrown inside the transaction, so the purchase row it may have
            // written is rolled back with it.
            return back()->withErrors(['seats' => $e->getMessage()]);
        }

        return $this->pay($held, $method, $data);
    }

    /**
     * The seats are held (committed, so a payment callback can find the
     * order); now start paying for them. A refusal is a response already.
     */
    private function pay($held, string $method, array $data)
    {
        if (! $held instanceof TicketPurchase) {
            return $held;
        }

        return TicketOrderController::respond(
            $this->checkout->start($held, $method, $data['phone'] ?? null, route('fan.tickets.orders.callback', $held)),
            $held,
        );
    }

    /** A new order: unpaid, with its seats held for HOLD_MINUTES. */
    private function holdAttributes(string $method): array
    {
        return [
            'reference' => 'MDA-'.strtoupper(Str::random(8)),
            'status' => TicketPurchase::PENDING,
            'expires_at' => now()->addMinutes(TicketPurchase::HOLD_MINUTES),
            'paid_with' => $method,
        ];
    }

    /**
     * A hospitality box: the whole box, at the box's price. The box id is
     * client-supplied, so it is scoped to THIS fixture, and a box booked by
     * anyone (here or through another channel) is refused. Boxes are not part
     * of the tiers, so the fixture's seat totals do not move.
     */
    private function buyBox(Request $request, Ticket $ticket, array $data)
    {
        $box = $ticket->boxes()->whereKey($data['ticket_box_id'])->lockForUpdate()->first();

        if (! $box) {
            return back()->withErrors(['ticket_box_id' => 'That box is not part of this match.']);
        }

        if ($box->isBooked()) {
            return back()->withErrors(['ticket_box_id' => $box->name.' has just been booked.']);
        }

        $purchase = TicketPurchase::create([
            'user_id' => $request->user()->id,
            'ticket_id' => $ticket->id,
            'tier_name' => 'Hospitality',
            'ticket_box_id' => $box->id,
            'box_name' => $box->name,
            'quantity' => $box->seats,
            // Price from the box row, never the request. `total` is the box
            // price exactly; the per-seat figure is for display.
            'unit_price' => round((float) $box->price / max(1, $box->seats), 2),
            'total' => $box->price,
            'currency' => $ticket->currency,
        ] + $this->holdAttributes($data['paid_with'] ?? 'card'));

        // Held like seats: the box is off sale while the fan pays.
        $box->update(['booked_at' => now(), 'ticket_purchase_id' => $purchase->id]);

        return $purchase;
    }

    private function buy(Request $request, Ticket $ticket, array $data, ?array $chosen)
    {
        $ticket->refresh();

        $tier = null;

        if (! empty($data['ticket_tier_id'])) {
            // Scoped to THIS fixture's tiers — a tier id is client-supplied
            // and must never be trusted to belong to the ticket in the URL,
            // or a fan could buy a cheap tier's price into a dear fixture.
            $tier = $ticket->tiers()
                ->whereKey($data['ticket_tier_id'])
                ->lockForUpdate()
                ->first();

            if (! $tier) {
                return back()->withErrors(['ticket_tier_id' => 'That seating tier is not available for this match.']);
            }
        }

        // A tier with blocks sells BY block: the seats of one order sit
        // together, so they must fit in a single block.
        $block = null;

        if ($tier && $tier->blocks()->exists()) {
            if (! empty($data['ticket_block_id'])) {
                // Scoped to this tier of this fixture — a block id from
                // another match, or another tier's block, is refused.
                $block = $tier->blocks()
                    ->whereKey($data['ticket_block_id'])
                    ->lockForUpdate()
                    ->first();

                if (! $block) {
                    return back()->withErrors(['ticket_block_id' => 'That block is not part of the '.$tier->name.' tier for this match.']);
                }

                if ($block->remaining < $data['quantity']) {
                    return back()->withErrors([
                        'quantity' => 'Block '.$block->code.' has '.$block->remaining.' seats left.',
                    ]);
                }
            } else {
                $block = $tier->bestBlockFor($data['quantity']);

                if (! $block) {
                    return back()->withErrors([
                        'quantity' => $tier->remaining >= $data['quantity']
                            ? 'No single '.$tier->name.' block has '.$data['quantity'].' seats together. Try fewer seats or another tier.'
                            : $tier->name.' has '.$tier->remaining.' seats left.',
                    ]);
                }

                $block = $tier->blocks()->whereKey($block->id)->lockForUpdate()->first();
            }
        }

        $available = $block ? $block->remaining : ($tier ? $tier->remaining : $ticket->remaining);

        if ($available < $data['quantity']) {
            $where = $tier ? $tier->name.' has' : 'Only';

            return back()->withErrors([
                'quantity' => $tier
                    ? $where.' '.$available.' seats left.'
                    : 'Only '.$available.' seats left.',
            ]);
        }

        // Price comes from the block (its stand's price, else the tier's),
        // never from the request.
        $unit = $block ? $block->unitPrice() : (float) ($tier->price ?? $ticket->price);

        if (isset($data['quoted_unit_price']) && $unit > (float) $data['quoted_unit_price'] + 0.005) {
            return back()->withErrors([
                'quantity' => 'Seats at '.number_format((float) $data['quoted_unit_price'], 2)
                    .' are no longer available for '.$data['quantity'].' together. The best now cost '
                    .number_format($unit, 2).' each: check the price and pay again.',
            ]);
        }

        $total = round($unit * $data['quantity'], 2);

        $purchase = TicketPurchase::create([
            'user_id' => $request->user()->id,
            'ticket_id' => $ticket->id,
            'ticket_tier_id' => $tier?->id,
            'tier_name' => $tier?->name,
            'ticket_block_id' => $block?->id,
            'block_code' => $block?->code,
            'quantity' => $data['quantity'],
            'unit_price' => $unit,
            'total' => $total,
            'currency' => $ticket->currency,
        ] + $this->holdAttributes($data['paid_with'] ?? 'card'));

        if ($block) {
            // Seats own the count: the block's `sold` is its seat rows,
            // then the tier and fixture totals follow, in that order.
            $block->assignSeats($purchase, $data['quantity'], $chosen);
            $tier->syncBlockTotals();
            $ticket->syncTierTotals();
        } elseif ($tier) {
            // A legacy tier with no blocks owns its own count.
            $tier->increment('sold', $data['quantity']);
            $ticket->syncTierTotals();
        } else {
            $ticket->increment('sold', $data['quantity']);
        }

        return $purchase;
    }

    /**
     * One block's seat map: its grid and which seats are taken. Fetched when
     * a fan opens a block, rather than sent with every ticket — a fixture has
     * tens of thousands of seats and the fan looks at one block.
     */
    public function seats(Ticket $ticket, TicketBlock $block)
    {
        // The block must belong to this fixture. Route-model binding is not
        // an authorization check (see CLAUDE.md).
        abort_unless($block->tier && $block->tier->ticket_id === $ticket->id && $ticket->is_active, 404);

        TicketPurchase::releaseLapsed($ticket->id);

        // Older sales get their seats first, so `taken` agrees with `sold`.
        $block->seatAllSales();
        $grid = $block->grid();

        return response()->json([
            'block_id' => $block->id,
            'code' => $block->code,
            'stand' => $block->stand,
            'rows' => $grid['rows'],
            'per_row' => $grid['per_row'],
            'last_row' => $grid['last_row'],
            'capacity' => $block->capacity,
            'remaining' => $block->fresh()->remaining,
            // "row:number", compact: a full Upper block is ~500 of them.
            'taken' => array_keys($block->takenMap()),
        ]);
    }

    public function purchases(Request $request)
    {
        return Inertia::render('Fan/Tickets/Purchases', [
            'purchases' => $this->userPurchases($request->user()->id),
        ]);
    }

    private function userPurchases(int $userId): array
    {
        return TicketPurchase::query()
            ->where('user_id', $userId)
            // A released hold was never a ticket.
            ->where('status', '!=', TicketPurchase::EXPIRED)
            ->with(['ticket.tiers.blocks', 'block', 'seats'])
            ->orderByDesc('created_at')
            ->get()
            ->map(function (TicketPurchase $p) {
                return [
                    'id' => $p->id,
                    'reference' => $p->reference,
                    'quantity' => $p->quantity,
                    'unit_price' => (float) $p->unit_price,
                    'total' => (float) $p->total,
                    'currency' => $p->currency,
                    'status' => $p->status,
                    'expires_at' => $p->expires_at?->toIso8601String(),
                    'paid_with' => $p->paid_with,
                    // Snapshot, so a receipt still names its tier after the
                    // tier row itself is gone.
                    'tier_name' => $p->tier_name,
                    'block_code' => $p->block_code,
                    'block_stand' => $p->block_code ? $p->block?->stand_name : null,
                    // "Row 4 · Seats 7–9" — the server formats it, so the
                    // receipt and the e-Ticket cannot word it differently.
                    'seats' => $p->seats->map(fn ($seat) => ['row' => $seat->row, 'number' => $seat->number])->all(),
                    'seat_label' => TicketSeatLabel::for($p->seats),
                    'box_name' => $p->box_name,
                    'created_at' => $p->created_at,
                    'ticket' => $p->ticket ? $this->format($p->ticket) : null,
                ];
            })
            ->all();
    }

    private function format(Ticket $t): array
    {
        $partner = PartnerProfile::where('user_id', $t->partner_id)->first();

        return [
            'id' => $t->id,
            'tournament_id' => $t->tournament_id,
            'home_team' => $t->home_team,
            'home_team_code' => $t->home_team_code,
            'away_team' => $t->away_team,
            'away_team_code' => $t->away_team_code,
            'stage' => $t->stage,
            'kickoff_at' => $t->kickoff_at,
            'venue_slug' => $t->venue_slug,
            'venue_name' => $t->venue_name,
            'venue_city' => $t->venue_city,
            'venue_country' => $t->venue_country,
            'venue_capacity' => $t->venue_capacity,
            'price' => (float) $t->price,
            'currency' => $t->currency,
            'capacity' => $t->capacity,
            'sold' => $t->sold,
            'remaining' => $t->remaining,
            'sold_pct' => $t->sold_pct,
            'is_sold_out' => $t->is_sold_out,
            'hero_image' => $t->coverImage(),
            // How this match is paid for: the methods the dialog offers, and
            // whether it is a demo checkout (no money moves).
            'checkout' => [
                'mode' => $this->checkout->mode($t->currency ?: 'USD', (float) $t->price),
                'methods' => $this->checkout->methods($t->currency ?: 'USD', (float) $t->price),
            ],

            // Seating tiers drive the purchase picker AND the 3D bowl, which
            // read the same rows so the map cannot disagree with what is on
            // sale beside it.
            'tiers' => $t->tiers->map(fn ($tier) => [
                'id' => $tier->id,
                'key' => $tier->key,
                'name' => $tier->name,
                'price' => (float) $tier->price,
                // What a fan is quoted: the cheapest block with room. Equal
                // to `price` until a partner sets stand prices.
                'from_price' => $tier->fromPrice(),
                'capacity' => $tier->capacity,
                'sold' => $tier->sold,
                'remaining' => $tier->remaining,
                'sold_pct' => $tier->sold_pct,
                'is_sold_out' => $tier->is_sold_out,
            ])->values()->all(),

            // Null for a fixture whose venue is not in the stadium catalogue —
            // the page then simply omits the bowl.
            'bowl' => $this->bowls->forTicket($t),

            'partner' => $partner ? [
                'slug' => $partner->slug,
                'display_name' => $partner->display_name,
                'theme_accent' => $partner->theme_accent,
                'logo_url' => $partner->logo_url,
                'verified' => optional(User::find($t->partner_id))->verification_status === 'verified',
            ] : null,
        ];
    }
}
