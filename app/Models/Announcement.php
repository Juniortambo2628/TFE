<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Okjt\Kit\Revisions\RecordsRevisions;

class Announcement extends Model
{
    use RecordsRevisions;

    protected string $revisionModule = 'announcements';

    protected $fillable = [
        'title', 'content', 'type', 'is_active', 'expires_at',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'expires_at' => 'datetime',
    ];

    public function scopeActive($query)
    {
        return $query->where('is_active', true)
            ->where(function ($q) {
                $q->whereNull('expires_at')
                    ->orWhere('expires_at', '>', now());
            });
    }

    /**
     * The message as text, line breaks kept (Dec 2026). Fans' pages print it
     * as text; older ones may have been typed with HTML tags, which would
     * otherwise show.
     */
    public function plainContent(): string
    {
        $text = preg_replace('/<br\s*\/?>|<\/(p|div|li|h[1-6])>/i', "\n", (string) $this->content);

        return trim(html_entity_decode(strip_tags($text), ENT_QUOTES | ENT_HTML5));
    }
}
