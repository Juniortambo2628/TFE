<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Okjt\Kit\Revisions\RecordsRevisions;

class Event extends Model
{
    use RecordsRevisions;

    protected string $revisionModule = 'events';

    protected $fillable = [
        'title',
        'description',
        'date',
        'time',
        'location',
        'venue',
        'category',
        'type',
        'image',
        'is_featured',
    ];

    protected $casts = [
        'date' => 'date',
        'is_featured' => 'boolean',
    ];

    protected $appends = ['image_url'];

    public function getImageUrlAttribute()
    {
        return $this->image ? asset('storage/'.$this->image) : asset('assets/img/logo/TFE-logo.png');
    }

    public function rsvps()
    {
        return $this->hasMany(EventRsvp::class);
    }
}
