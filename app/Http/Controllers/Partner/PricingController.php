<?php

namespace App\Http\Controllers\Partner;

use App\Http\Controllers\Controller;
use App\Models\Ticket;
use App\Models\TicketBlock;
use App\Models\TicketTier;
use App\Services\StadiumBowlService;
use App\Support\StadiumLayout;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

/**
 * Partner → Pricing: a ticketing partner's seat prices per match, as a grid
 * of tiers × stands.
 *
 * Each tier has a BASE price; a stand price, where set, overrides it for
 * every block of that stand in that tier (`ticket_blocks.price`). A blank
 * stand cell means "the base price", stored as null, so a later change to
 * the base carries through to it.
 *
 * Seats already sold keep the price on their receipt
 * (`ticket_purchases.unit_price`); a new price applies to sales from now on.
 *
 * Scoped to the partner's OWN fixtures (404 otherwise), like Hospitality.
 */
class PricingController extends Controller
{
    public const MAX_PRICE = 1000000;

    public function __construct(private StadiumBowlService $bowls) {}

    public function index(Request $request)
    {
        $partnerId = $request->user()->id;

        $fixtures = Ticket::query()
            ->where('partner_id', $partnerId)
            ->whereHas('tiers')
            ->orderBy('kickoff_at')
            ->get();

        $selected = $fixtures->firstWhere('id', (int) $request->query('ticket')) ?? $fixtures->first();

        return Inertia::render('Partner/Pricing', [
            'fixtures' => $fixtures->map(fn (Ticket $t) => [
                'id' => $t->id,
                'label' => $t->home_team.' vs '.$t->away_team,
                'kickoff_at' => $t->kickoff_at,
                'venue_name' => $t->venue_name,
                'currency' => $t->currency,
            ])->values()->all(),
            'selectedId' => $selected?->id,
            'grid' => $selected ? $this->grid($selected) : null,
            'stands' => array_map(fn ($s) => ['key' => $s['key'], 'name' => $s['name']], StadiumLayout::stands()),
            // The fan's own map, so the partner can hover a block and read
            // the price a fan will be charged there.
            'bowl' => $selected ? $this->bowls->forTicket($selected->load('tiers.blocks', 'boxes')) : null,
        ]);
    }

    /**
     * Save one match's prices. `tiers` is keyed by tier key:
     *   { vip: { base: 240, stands: { west: 300, north: null, … } }, … }
     * A stand left blank (null) follows the base price.
     */
    public function update(Request $request, Ticket $ticket)
    {
        abort_unless($ticket->partner_id === $request->user()->id, 404);

        $standKeys = array_column(StadiumLayout::stands(), 'key');

        $data = $request->validate([
            'tiers' => ['required', 'array'],
            'tiers.*.base' => ['required', 'numeric', 'min:1', 'max:'.self::MAX_PRICE],
            'tiers.*.stands' => ['nullable', 'array'],
            'tiers.*.stands.*' => ['nullable', 'numeric', 'min:1', 'max:'.self::MAX_PRICE],
        ], [
            'tiers.*.base.required' => 'Every tier needs a base price.',
            'tiers.*.base.min' => 'A base price must be at least 1.',
            'tiers.*.stands.*.min' => 'A stand price must be at least 1, or blank to use the base price.',
        ]);

        // Only this match's own tiers and the stands that exist: a key from
        // the request that matches neither is refused, not ignored.
        $tiers = $ticket->tiers()->get()->keyBy('key');

        foreach ($data['tiers'] as $tierKey => $row) {
            if (! $tiers->has($tierKey)) {
                return back()->withErrors(['tiers' => 'This match has no '.$tierKey.' tier.']);
            }

            foreach (array_keys($row['stands'] ?? []) as $standKey) {
                if (! in_array($standKey, $standKeys, true)) {
                    return back()->withErrors(['tiers' => 'There is no '.$standKey.' stand.']);
                }
            }
        }

        DB::transaction(function () use ($data, $tiers) {
            foreach ($data['tiers'] as $tierKey => $row) {
                /** @var TicketTier $tier */
                $tier = $tiers[$tierKey];
                $base = round((float) $row['base'], 2);
                $tier->update(['price' => $base]);

                foreach ($row['stands'] ?? [] as $standKey => $price) {
                    // Blank, or the same as the base: no override, so the
                    // stand follows the base when it changes later.
                    $override = $price === null || round((float) $price, 2) === $base
                        ? null
                        : round((float) $price, 2);

                    $tier->blocks()->where('stand', $standKey)->update(['price' => $override]);
                }
            }
        });

        return redirect()->route('partner.pricing.index', ['ticket' => $ticket->id])
            ->with('success', 'Prices saved. They apply to sales from now on.');
    }

    /**
     * The grid for one match: per tier, its base price and, per stand, the
     * override (null = base), the stand's seats and how many are sold.
     */
    private function grid(Ticket $ticket): array
    {
        $tiers = $ticket->tiers()->with('blocks')->get();

        return [
            'currency' => $ticket->currency,
            'tiers' => $tiers->map(function (TicketTier $tier) {
                $byStand = $tier->blocks->groupBy('stand');

                return [
                    'key' => $tier->key,
                    'name' => $tier->name,
                    'base' => (float) $tier->price,
                    'from' => $tier->fromPrice(),
                    'stands' => collect(StadiumLayout::stands())->mapWithKeys(function ($stand) use ($byStand) {
                        /** @var Collection<int, TicketBlock> $blocks */
                        $blocks = $byStand->get($stand['key'], collect());
                        // Set per stand, so its blocks agree; read the first
                        // that has one in case a block was set on its own.
                        $override = $blocks->first(fn (TicketBlock $b) => $b->price !== null)?->price;

                        return [$stand['key'] => [
                            'price' => $override !== null ? (float) $override : null,
                            'seats' => (int) $blocks->sum('capacity'),
                            'sold' => (int) $blocks->sum('sold'),
                        ]];
                    })->all(),
                ];
            })->values()->all(),
        ];
    }
}
