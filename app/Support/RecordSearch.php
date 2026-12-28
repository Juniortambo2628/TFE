<?php

namespace App\Support;

use App\Models\Booking;
use App\Models\Budget;
use App\Models\LearningResource;
use App\Models\Listing;
use App\Models\LoanApplication;
use App\Models\PartnerProfile;
use App\Models\Ticket;
use App\Models\TicketPurchase;
use App\Models\Tribe;
use App\Models\User;
use Closure;
use Illuminate\Support\Collection;

/**
 * The records a dashboard's header search finds beside its pages, for
 * everyone but admins (Admin\SearchController).
 *
 * Each group asks for what the person may already see, with the same scope as
 * the page it links to: their own trips and orders, what is on sale, a
 * partner's own queue. Links are paths, because the kit's search opens them
 * through its own router.
 */
class RecordSearch
{
    private const PER_GROUP = 5;

    private string $like;

    public function __construct(private User $user, private string $q)
    {
        $this->like = "%{$q}%";
    }

    /** @return Collection<int, array{to: string, title: ?string, text: ?string, group: string, icon: string}> */
    public function results(string $tournamentId): Collection
    {
        if (mb_strlen($this->q) < 2) {
            return collect();
        }

        return collect(match (true) {
            (bool) $this->user->is_partner => $this->forPartner(),
            $this->user->isInstitution() => [$this->trips(), $this->bookings(), $this->resources()],
            default => [
                $this->trips(),
                $this->bookings(),
                $this->orders(),
                $this->tickets($tournamentId),
                $this->packages($tournamentId),
                $this->tribes($tournamentId),
                $this->partners(),
            ],
        })->flatten(1)->values();
    }

    private function forPartner(): array
    {
        return match ($this->user->partner_type) {
            'ticketing_partner' => [$this->fixtures(), $this->sales()],
            'finance_partner' => [$this->loans(), $this->ownListings()],
            default => [$this->requests(), $this->ownListings()],
        };
    }

    // ---- a fan's or a school's own ----

    private function trips(): Collection
    {
        return $this->rows(
            Budget::query()->where('user_id', $this->user->id)->where('name', 'like', $this->like)->latest(),
            fn (Budget $b) => [route('fan.budget-calculator', ['id' => $b->id], false), $b->name, $b->reference_id],
            'Trips', 'fa-route',
        );
    }

    private function bookings(): Collection
    {
        return $this->rows(
            Booking::query()->where('user_id', $this->user->id)->where('package_name', 'like', $this->like)->latest(),
            fn (Booking $b) => [route('fan.bookings.show', $b, false), $b->package_name, ucfirst(str_replace('_', ' ', $b->status))],
            'Bookings', 'fa-suitcase',
        );
    }

    private function orders(): Collection
    {
        return $this->rows(
            TicketPurchase::query()->where('user_id', $this->user->id)
                ->where('status', '!=', TicketPurchase::EXPIRED)
                ->where(fn ($w) => $w->where('reference', 'like', $this->like)->orWhereHas('ticket', $this->fixture()))
                ->with('ticket')->latest(),
            fn (TicketPurchase $p) => [route('fan.tickets.orders.show', $p, false), $this->match($p->ticket) ?? 'Match ticket', $p->reference],
            'Ticket orders', 'fa-receipt',
        );
    }

    // ---- what is on offer ----

    private function tickets(string $tournamentId): Collection
    {
        return $this->rows(
            Ticket::query()->active()->forTournament($tournamentId)->where($this->fixture())->orderBy('kickoff_at'),
            fn (Ticket $t) => [route('fan.tickets.index', ['search' => $t->home_team], false), $this->match($t), $t->venue_name],
            'Tickets', 'fa-ticket-alt',
        );
    }

    private function packages(string $tournamentId): Collection
    {
        return $this->rows(
            Listing::query()->approved()->active()->forTournament($tournamentId)->where('name', 'like', $this->like)->orderBy('name'),
            fn (Listing $l) => [route('fan.packages.show', $l, false), $l->name, $l->location],
            'Packages', 'fa-box',
        );
    }

    /** Invite-only tribes only to their own members: nobody else can ask to join one. */
    private function tribes(string $tournamentId): Collection
    {
        return $this->rows(
            Tribe::query()->forTournament($tournamentId)->where('name', 'like', $this->like)
                ->where(fn ($w) => $w->where('privacy', '!=', 'invite_only')
                    ->orWhereHas('members', fn ($m) => $m->where('user_id', $this->user->id)))
                ->orderBy('name'),
            fn (Tribe $t) => [route('fan.tribes.show', $t, false), $t->name, null],
            'Tribes', 'fa-users',
        );
    }

    private function partners(): Collection
    {
        return $this->rows(
            PartnerProfile::query()->public()->where('display_name', 'like', $this->like)->orderBy('display_name'),
            fn (PartnerProfile $p) => [route('partners.hub', $p->slug, false), $p->display_name, $p->tagline],
            'Partners', 'fa-handshake',
        );
    }

    private function resources(): Collection
    {
        return $this->rows(
            LearningResource::query()->published()->where('title', 'like', $this->like)->orderBy('title'),
            fn (LearningResource $r) => [route('learn.show', $r->slug, false), $r->title, LearningResource::CATEGORIES[$r->category] ?? null],
            'Learning hub', 'fa-graduation-cap',
        );
    }

    // ---- a partner's own ----

    private function requests(): Collection
    {
        return $this->rows(
            Budget::query()->inPartnerQueue($this->user->id)
                ->where(fn ($w) => $w->where('name', 'like', $this->like)
                    ->orWhereHas('user', fn ($u) => $u->where('name', 'like', $this->like)))
                ->with('user')->latest(),
            fn (Budget $b) => [route('partner.requests.show', $b, false), $b->name ?: $b->reference_id, $b->user?->name],
            'Requests', 'fa-suitcase',
        );
    }

    private function loans(): Collection
    {
        return $this->rows(
            LoanApplication::query()->forPartner($this->user->id)
                ->where(fn ($w) => $w->where('purpose', 'like', $this->like)
                    ->orWhereHas('user', fn ($u) => $u->where('name', 'like', $this->like)))
                ->with('user')->latest(),
            fn (LoanApplication $l) => [route('partner.loans.show', $l, false), $l->user?->name, $l->purpose ?: 'General financing'],
            'Loan requests', 'fa-hand-holding-usd',
        );
    }

    private function ownListings(): Collection
    {
        return $this->rows(
            Listing::query()->publishedBy(User::class, $this->user->id)->where('name', 'like', $this->like)->orderBy('name'),
            fn (Listing $l) => [route('partner.listings.index', ['search' => $l->name], false), $l->name, $l->is_active ? 'Published' : 'Hidden'],
            'Listings', 'fa-tags',
        );
    }

    private function fixtures(): Collection
    {
        return $this->rows(
            Ticket::query()->where('partner_id', $this->user->id)->where($this->fixture())->orderBy('kickoff_at'),
            fn (Ticket $t) => [route('partner.tickets.index', ['search' => $t->home_team], false), $this->match($t), $t->venue_name],
            'Tickets', 'fa-ticket-alt',
        );
    }

    private function sales(): Collection
    {
        return $this->rows(
            TicketPurchase::query()
                ->whereHas('ticket', fn ($t) => $t->where('partner_id', $this->user->id))
                ->where('status', '!=', TicketPurchase::EXPIRED)
                ->where(fn ($w) => $w->where('reference', 'like', $this->like)
                    ->orWhereHas('user', fn ($u) => $u->where('name', 'like', $this->like)))
                ->with('ticket', 'user')->latest(),
            fn (TicketPurchase $p) => [route('partner.tickets.sales', ['search' => $p->reference], false), $p->reference, trim($p->user?->name.' · '.$this->match($p->ticket), ' ·')],
            'Sales', 'fa-cash-register',
        );
    }

    // ----

    private function fixture(): Closure
    {
        return fn ($w) => $w->where(fn ($t) => $t->where('home_team', 'like', $this->like)
            ->orWhere('away_team', 'like', $this->like)
            ->orWhere('venue_name', 'like', $this->like)
            ->orWhere('venue_city', 'like', $this->like));
    }

    private function match(?Ticket $ticket): ?string
    {
        return $ticket ? $ticket->home_team.' vs '.$ticket->away_team : null;
    }

    /** @param  Closure(mixed): array{0: string, 1: ?string, 2: ?string}  $row */
    private function rows($query, Closure $row, string $group, string $icon): Collection
    {
        return $query->limit(self::PER_GROUP)->get()->map(function ($record) use ($row, $group, $icon) {
            [$to, $title, $text] = $row($record);

            return compact('to', 'title', 'text', 'group', 'icon');
        });
    }
}
