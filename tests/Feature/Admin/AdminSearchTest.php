<?php

namespace Tests\Feature\Admin;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The header search's records (Admin\SearchController). */
class AdminSearchTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_an_admin_can_search_people(): void
    {
        $this->get(route('admin.search', ['q' => 'amina']))->assertRedirect(route('login'));

        $response = $this->actingAs(User::factory()->create())->getJson(route('admin.search', ['q' => 'amina']));
        $this->assertNotSame(200, $response->status());
    }

    public function test_it_finds_people_and_tournaments_and_links_by_path(): void
    {
        User::factory()->create(['name' => 'Amina Otieno', 'email' => 'amina@example.com']);
        $this->actingAs(User::factory()->create(['is_admin' => true, 'name' => 'Boss']));

        $people = $this->getJson(route('admin.search', ['q' => 'amina']))->assertOk()->json('results');
        $this->assertSame(['Amina Otieno'], array_column($people, 'title'));
        $this->assertSame('People', $people[0]['group']);
        $this->assertStringStartsWith('/admin/users?', $people[0]['to']);

        $found = $this->getJson(route('admin.search', ['q' => 'afcon']))->json('results');
        $this->assertContains('/admin/tournaments/afcon_2027', array_map(fn ($r) => preg_replace('#/edit$#', '', $r['to']), $found));
    }

    public function test_one_letter_finds_nothing(): void
    {
        $this->actingAs(User::factory()->create(['is_admin' => true, 'name' => 'Boss']))
            ->getJson(route('admin.search', ['q' => 'b']))
            ->assertExactJson(['results' => []]);
    }
}
