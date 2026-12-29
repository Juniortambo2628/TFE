<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Okjt\Kit\Revisions\RecordsRevisions;

class News extends Model
{
    use RecordsRevisions;

    protected string $revisionModule = 'news';

    protected $fillable = [
        'title',
        'content',
        'image',
        'category',
        'is_published',
    ];

    protected $casts = [
        'is_published' => 'boolean',
    ];

    protected $appends = ['image_url'];

    public function getImageUrlAttribute()
    {
        return $this->image ? asset('storage/'.$this->image) : asset('assets/img/logo/TFE-logo.png');
    }
}
