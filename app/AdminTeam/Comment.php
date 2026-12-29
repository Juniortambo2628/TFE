<?php

namespace App\AdminTeam;

use App\Models\Ad;
use App\Models\Announcement;
use App\Models\ContactMessage;
use App\Models\Event;
use App\Models\Listing;
use App\Models\News;
use App\Models\Tribe;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Okjt\Kit\Revisions\RecordsRevisions;

/**
 * A comment one admin leaves for the others on a record: an article, a
 * partner, a message from the contact form. Only admins ever read them.
 */
class Comment extends Model
{
    protected $table = 'admin_comments';

    protected $fillable = ['subject_type', 'subject_id', 'parent_id', 'user_id', 'body', 'edited_at'];

    protected $casts = ['edited_at' => 'datetime'];

    /** What can be commented on: the page that lists it, and how to name one. */
    public const SUBJECTS = [
        'news' => ['route' => 'admin.news.index', 'model' => News::class, 'label' => 'title'],
        'announcements' => ['route' => 'admin.announcements', 'model' => Announcement::class, 'label' => 'title'],
        'ads' => ['route' => 'admin.ads.index', 'model' => Ad::class, 'label' => 'title'],
        'events' => ['route' => 'admin.events', 'model' => Event::class, 'label' => 'title'],
        'tribes' => ['route' => 'admin.tribes.index', 'model' => Tribe::class, 'label' => 'name'],
        'listing-approvals' => ['route' => 'admin.listing-approvals.index', 'model' => Listing::class, 'label' => 'name'],
        'partners' => ['route' => 'admin.partners.index', 'model' => User::class, 'label' => 'name'],
        'messages' => ['route' => 'admin.messages', 'model' => ContactMessage::class, 'label' => 'subject'],
        'tournaments' => ['route' => 'admin.tournaments.index'],
    ];

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function replies(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id')->oldest()->oldest('id');
    }

    public function scopeAbout(Builder $query, string $type, string $id): void
    {
        $query->where('subject_type', $type)->where('subject_id', $id);
    }

    /**
     * A deleted record's comments go with it, unless it has a version history:
     * then it can come back, and they with it.
     */
    public static function followRecords(): void
    {
        foreach (self::SUBJECTS as $type => $subject) {
            if (isset($subject['model']) && ! in_array(RecordsRevisions::class, class_uses_recursive($subject['model']))) {
                $subject['model']::deleted(fn (Model $record) => self::about($type, $record->getKey())->delete());
            }
        }
    }

    /** The record's name, or null when there is no such record. */
    public static function nameOf(string $type, string $id): ?string
    {
        if ($type === 'tournaments') {
            return config('tournaments.tournaments')[$id]['name'] ?? null;
        }

        ['model' => $model, 'label' => $label] = self::SUBJECTS[$type];
        $record = $model::query()->when($type === 'partners', fn ($q) => $q->where('is_partner', true))->find($id);

        return $record ? ($record->{$label} ?: 'Untitled') : null;
    }
}
