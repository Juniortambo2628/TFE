<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;
use Okjt\Kit\Revisions\RecordsRevisions;

class SiteSetting extends Model
{
    use HasFactory, RecordsRevisions;

    protected $fillable = ['key', 'value', 'type', 'group'];

    /** Keys the Tournaments pages write; the Content page's groups are below. */
    private const TOURNAMENT_KEYS = ['tournament_', 'hero_bg_', 'stadium_', 'active_tournament'];

    /** The admin page a setting is edited on, for the version history. */
    public function revisionModule(array $changed = []): string
    {
        return match (true) {
            Str::startsWith($this->key, self::TOURNAMENT_KEYS) => 'tournaments',
            Str::startsWith($this->key, ['page_hero_', 'landing_v2_']) => 'content',
            default => 'settings',
        };
    }

    public function revisionLabel(): string
    {
        return Str::headline(Str::after($this->key, 'landing_v2_'));
    }

    // Helper to get value
    public static function get($key, $default = null)
    {
        $setting = self::where('key', $key)->first();

        return $setting ? $setting->value : $default;
    }

    // Helper to set value
    public static function set($key, $value, $type = 'text', $group = 'general')
    {
        self::updateOrCreate(
            ['key' => $key],
            ['value' => $value, 'type' => $type, 'group' => $group]
        );
    }
}
