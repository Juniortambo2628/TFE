<?php

namespace App\Models;

use App\Services\TournamentService;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Budget extends Model
{
    use HasFactory;

    /**
     * A partner's Convert queue: the active budgets whose fan picked one of
     * that partner's listings (Sprint 56). The ONE definition — the request
     * queue, the brief's authorization and partner messaging all use it,
     * because a second copy is how messaging stayed unscoped (Sprint 70).
     */
    public function scopeInPartnerQueue($query, int $partnerId)
    {
        $listingIds = Listing::query()
            ->publishedBy(User::class, $partnerId)
            ->pluck('id');

        return $query->where('is_active', true)->whereIn('listing_id', $listingIds);
    }

    protected $fillable = [
        'user_id',
        'tournament_id',
        'listing_id',
        'name',
        'total_cost',
        'currency',
        'match_ids',
        'accommodation_level',
        'flight_class',
        'breakdown',
        'nights',
        'is_active',
        'partner_status',
        'partner_cost',
        'partner_breakdown',
        'partner_notes',
        'partner_document',
    ];

    protected $casts = [
        'match_ids' => 'array',
        'breakdown' => 'array',
        'is_active' => 'boolean',
        'partner_breakdown' => 'array',
    ];

    protected $appends = ['match_count', 'reference_id'];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Backwards-compat: `Budget->package` still works for older code
     * that expects the pre-rename accessor name, but the FK is now
     * listing_id under the hood.
     */
    public function listing()
    {
        return $this->belongsTo(Listing::class);
    }

    public function package()
    {
        return $this->belongsTo(Listing::class, 'listing_id');
    }

    /**
     * The school's declaration, when this request is a school group.
     *
     * Null for an ordinary fan's trip, which is the overwhelming majority —
     * so every reader must treat its absence as normal, not as missing data.
     */
    public function schoolDeclaration()
    {
        return $this->hasOne(SchoolGroupDeclaration::class);
    }

    /**
     * Does this request put minors on a plane, in a hotel or in a stand?
     *
     * Derived from the declaration's counts rather than stored, so it can
     * never disagree with the numbers a partner is reading beside it.
     */
    public function involvesMinors(): bool
    {
        return (bool) $this->schoolDeclaration?->involvesMinors();
    }

    /**
     * Resolve the full tournament payload for this budget from config
     * (there is no Tournament model — tournaments live in config/tournaments.php
     * and are enriched at runtime by TournamentService).
     */
    public function getTournamentAttribute(): ?array
    {
        if (! $this->tournament_id) {
            return null;
        }

        return app(TournamentService::class)->get($this->tournament_id);
    }

    public function getMatchCountAttribute()
    {
        return is_array($this->match_ids) ? count($this->match_ids) : 0;
    }

    /**
     * What a set of quotes adds up to, per currency: dollars and shillings
     * are never added together.
     *
     * @param  iterable<Budget>  $budgets
     * @return array<string, float>
     */
    public static function quotedByCurrency(iterable $budgets): array
    {
        return collect($budgets)
            ->groupBy(fn (Budget $b) => $b->currency ?: 'USD')
            ->map(fn ($group) => (float) $group->sum('partner_cost'))
            ->sortDesc()
            ->all();
    }

    public function getReferenceIdAttribute(): string
    {
        return 'REQ-'.str_pad($this->id, 6, '0', STR_PAD_LEFT);
    }

    /** Where the owner and the quoting partner download the quote's document. */
    public function documentUrl(): ?string
    {
        return $this->partner_document ? route('budgets.document', $this) : null;
    }
}
