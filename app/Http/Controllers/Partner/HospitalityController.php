<?php

namespace App\Http\Controllers\Partner;

use App\Http\Controllers\Controller;
use App\Models\Ticket;
use App\Models\TicketBox;
use App\Models\TicketPurchase;
use App\Services\StadiumBowlService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * A ticketing partner's hospitality boxes: add, edit and remove them per
 * fixture, mark one booked through another channel (or release it), and copy
 * a fixture's boxes to another at the same ground.
 *
 * Every action is scoped to the partner's OWN fixtures, and every box to the
 * fixture in the URL. Route-model binding is not an authorization check
 * (CLAUDE.md, Sprint 56).
 *
 * A box sold through TFE (`ticket_purchase_id` set) belongs to that order:
 * it cannot be edited, removed or released here, or the fan's receipt would
 * describe a box that no longer matches, or no longer exists.
 */
class HospitalityController extends Controller
{
    public function __construct(private StadiumBowlService $bowls) {}

    public function index(Request $request)
    {
        $partnerId = $request->user()->id;

        $fixtures = Ticket::query()
            ->where('partner_id', $partnerId)
            ->withCount([
                'boxes',
                'boxes as booked_boxes_count' => fn ($q) => $q->whereNotNull('booked_at'),
            ])
            ->orderBy('kickoff_at')
            ->get();

        // The fixture asked for, if it is the partner's; else the first.
        $selected = $fixtures->firstWhere('id', (int) $request->query('ticket')) ?? $fixtures->first();
        $boxes = $selected ? $selected->boxes()->with('purchase.user')->get() : collect();

        return Inertia::render('Partner/Hospitality', [
            'fixtures' => $fixtures->map(fn (Ticket $t) => [
                'id' => $t->id,
                'label' => $t->home_team.' vs '.$t->away_team,
                'kickoff_at' => $t->kickoff_at,
                'venue_name' => $t->venue_name,
                'currency' => $t->currency,
                'boxes' => $t->boxes_count,
                'booked' => $t->booked_boxes_count,
            ])->values()->all(),
            'selectedId' => $selected?->id,
            'boxes' => $boxes->map(fn (TicketBox $b) => $this->format($b))->values()->all(),
            'stats' => $selected ? $this->stats($selected, $boxes) : null,
            // The fan's own map, so the partner sees what a fan will see.
            'bowl' => $selected ? $this->bowls->forTicket($selected->load('tiers.blocks', 'boxes')) : null,
            'limits' => ['boxes' => TicketBox::MAX_PER_FIXTURE, 'seats' => TicketBox::MAX_SEATS],
        ]);
    }

    public function store(Request $request, Ticket $ticket)
    {
        $this->owned($request, $ticket);

        if ($ticket->boxes()->count() >= TicketBox::MAX_PER_FIXTURE) {
            return back()->withErrors(['box' => 'A match can have at most '.TicketBox::MAX_PER_FIXTURE.' boxes: the map draws them as one row along the main stand.']);
        }

        $data = $this->validated($request, $ticket);
        $next = $this->nextNumber($ticket);

        $ticket->boxes()->create($data + [
            'code' => (string) $next,
            'sort_order' => $next,
        ]);

        return $this->back($ticket, $data['name'].' added.');
    }

    public function update(Request $request, Ticket $ticket, TicketBox $box)
    {
        $this->owned($request, $ticket, $box);

        if ($box->isSoldHere()) {
            return back()->withErrors(['box' => $box->name.' was sold through TFE, so it cannot be changed: the fan\'s order describes it.']);
        }

        $box->update($this->validated($request, $ticket, $box));

        return $this->back($ticket, $box->name.' saved.');
    }

    public function destroy(Request $request, Ticket $ticket, TicketBox $box)
    {
        $this->owned($request, $ticket, $box);

        if ($box->isSoldHere()) {
            return back()->withErrors(['box' => $box->name.' was sold through TFE, so it cannot be removed.']);
        }

        $name = $box->name;
        $box->delete();

        return $this->back($ticket, $name.' removed.');
    }

    /** Mark a box booked through another channel (a phone sale, a sponsor). */
    public function book(Request $request, Ticket $ticket, TicketBox $box)
    {
        $this->owned($request, $ticket, $box);

        return DB::transaction(function () use ($ticket, $box) {
            // Locked, as the fan purchase locks it: a fan booking this box at
            // the same moment must not be overwritten.
            $box = TicketBox::whereKey($box->id)->lockForUpdate()->first();

            if ($box->isBooked()) {
                return back()->withErrors(['box' => $box->name.' is already booked.']);
            }

            $box->update(['booked_at' => now()]);

            return $this->back($ticket, $box->name.' marked booked.');
        });
    }

    /** Put a box booked elsewhere back on sale. */
    public function release(Request $request, Ticket $ticket, TicketBox $box)
    {
        $this->owned($request, $ticket, $box);

        if ($box->isSoldHere()) {
            return back()->withErrors(['box' => $box->name.' was sold through TFE, so it cannot be released here.']);
        }

        $box->update(['booked_at' => null]);

        return $this->back($ticket, $box->name.' is on sale again.');
    }

    /**
     * Copy another of the partner's fixtures' boxes onto this one: names,
     * seats and prices, NOT bookings. A name the fixture already has is
     * skipped, so copying twice adds nothing, and the limit still holds.
     */
    public function copy(Request $request, Ticket $ticket)
    {
        $this->owned($request, $ticket);

        $data = $request->validate([
            'from_ticket_id' => [
                'required', 'integer',
                // `different:` compares with another FIELD, not a value.
                Rule::notIn([$ticket->id]),
                Rule::exists('tickets', 'id')->where('partner_id', $request->user()->id),
            ],
        ], [
            'from_ticket_id.exists' => 'Pick one of your own matches to copy from.',
            'from_ticket_id.not_in' => 'Pick a different match to copy from.',
        ]);

        $source = Ticket::find($data['from_ticket_id']);
        $have = $ticket->boxes()->pluck('name')->map(fn ($n) => mb_strtolower($n))->all();
        $room = TicketBox::MAX_PER_FIXTURE - count($have);
        $added = 0;

        foreach ($source->boxes as $box) {
            if ($added >= $room) {
                break;
            }

            if (in_array(mb_strtolower($box->name), $have, true)) {
                continue;
            }

            $next = $this->nextNumber($ticket);
            $ticket->boxes()->create([
                'code' => (string) $next,
                'name' => $box->name,
                'seats' => $box->seats,
                'price' => $box->price,
                'sort_order' => $next,
            ]);
            $added++;
        }

        $skipped = $source->boxes->count() - $added;

        return $this->back($ticket, $added === 0
            ? 'Nothing to copy: this match already has those boxes.'
            : $added.' box'.($added === 1 ? '' : 'es').' copied'.($skipped ? ', '.$skipped.' already here or over the limit' : '').'.');
    }

    /** 404, not 403, for someone else's fixture or a box of another fixture. */
    private function owned(Request $request, Ticket $ticket, ?TicketBox $box = null): void
    {
        abort_unless($ticket->partner_id === $request->user()->id, 404);

        if ($box) {
            abort_unless($box->ticket_id === $ticket->id, 404);
        }
    }

    private function validated(Request $request, Ticket $ticket, ?TicketBox $box = null): array
    {
        return $request->validate([
            'name' => [
                'required', 'string', 'max:60',
                // Fans pick boxes by name; two "Skybox 6"s on one match is a
                // booking mistake waiting to happen.
                Rule::unique('ticket_boxes', 'name')->where('ticket_id', $ticket->id)->ignore($box?->id),
            ],
            'seats' => ['required', 'integer', 'min:1', 'max:'.TicketBox::MAX_SEATS],
            'price' => ['required', 'numeric', 'min:1', 'max:1000000'],
        ], [
            'name.unique' => 'This match already has a box with that name.',
        ]);
    }

    /** Codes are the next whole number on this fixture, never reused within it. */
    private function nextNumber(Ticket $ticket): int
    {
        return (int) $ticket->boxes()->get(['code'])->max(fn ($b) => (int) $b->code) + 1;
    }

    private function stats(Ticket $ticket, $boxes): array
    {
        $sold = TicketPurchase::query()
            ->paid()
            ->where('ticket_id', $ticket->id)
            ->whereNotNull('ticket_box_id')
            ->get();

        return [
            'boxes' => $boxes->count(),
            'available' => $boxes->filter(fn ($b) => ! $b->isBooked())->count(),
            'booked' => $boxes->filter(fn ($b) => $b->isBooked())->count(),
            'sold_here' => $sold->count(),
            'revenue' => round((float) $sold->sum('total'), 2),
            'currency' => $ticket->currency,
        ];
    }

    private function format(TicketBox $b): array
    {
        return [
            'id' => $b->id,
            'code' => $b->code,
            'name' => $b->name,
            'seats' => $b->seats,
            'price' => (float) $b->price,
            'status' => $b->status(),
            'booked_at' => $b->booked_at,
            // Who bought it, for a box sold through TFE: the partner has to
            // look after these guests on the day.
            'order' => $b->isSoldHere() && $b->purchase ? [
                'reference' => $b->purchase->reference,
                'buyer' => $b->purchase->user?->name,
                'email' => $b->purchase->user?->email,
            ] : null,
        ];
    }

    private function back(Ticket $ticket, string $message)
    {
        return redirect()->route('partner.hospitality.index', ['ticket' => $ticket->id])
            ->with('success', $message);
    }
}
