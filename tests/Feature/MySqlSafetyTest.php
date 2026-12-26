<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\ActivityBadges;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/** Things MySQL refuses and SQLite, which the tests run on, lets through (Dec 2026). */
class MySqlSafetyTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_two_factor_secret_fits_its_column(): void
    {
        $this->assertGreaterThan(191, strlen(encrypt(str_repeat('A', 32))));
        $this->assertSame('text', Schema::getColumnType('user_security_settings', 'two_factor_secret'));
    }

    public function test_the_badge_counts_are_not_sorted_by_a_column_outside_the_group(): void
    {
        $user = User::factory()->create();
        DB::enableQueryLog();
        ActivityBadges::for($user);

        $grouped = collect(DB::getQueryLog())->pluck('query')->filter(fn ($sql) => str_contains($sql, 'group by'));
        $this->assertCount(1, $grouped);
        $this->assertStringNotContainsString('order by', $grouped->first());
    }
}
