<?php

namespace Tests\Feature\Admin;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Admin → Users: the list, its filters, and what an admin may not do to themselves. */
class UsersPageTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['is_admin' => true, 'name' => 'Mara Admin', 'email' => 'mara@example.com']);
    }

    private function props(array $query = []): array
    {
        return $this->actingAs($this->admin)->get(route('admin.users', $query))->assertOk()->viewData('page')['props'];
    }

    private function names(array $query): array
    {
        return array_column($this->props($query)['users']['data'], 'name');
    }

    public function test_every_account_is_counted_in_exactly_one_kind(): void
    {
        User::factory()->count(3)->create();
        User::factory()->count(2)->partner()->create();
        User::factory()->create(['account_type' => 'institution']);
        // Staff who also have a partner account are staff.
        User::factory()->partner()->create(['is_admin' => true]);

        $counts = $this->props()['counts'];

        $this->assertSame(['fan' => 3, 'partner' => 2, 'institution' => 1, 'admin' => 2], array_intersect_key($counts, array_flip(User::KINDS)));
        $this->assertSame(User::count(), $counts['all']);
        foreach (User::KINDS as $kind) {
            $rows = $this->props(['role' => $kind])['users']['data'];
            $this->assertCount($counts[$kind], $rows);
            $this->assertSame([$kind], array_values(array_unique(array_column($rows, 'kind'))));
        }
    }

    public function test_the_list_sorts_searches_and_filters_by_email(): void
    {
        User::factory()->create(['name' => 'Zed', 'email' => 'a@example.com', 'created_at' => now()->subDays(2)]);
        User::factory()->unverified()->create(['name' => 'Abe', 'email' => 'z@example.com', 'created_at' => now()->subDay()]);

        $this->assertSame(['Abe', 'Mara Admin', 'Zed'], $this->names(['sort' => 'name']));
        $this->assertSame(['Zed', 'Mara Admin', 'Abe'], $this->names(['sort' => 'email']));
        $this->assertSame(['Zed', 'Abe', 'Mara Admin'], $this->names(['sort' => 'oldest']));
        $this->assertSame(['Mara Admin', 'Abe', 'Zed'], $this->names([]));
        $this->assertSame(['Abe'], $this->names(['email' => 'unverified']));
        $this->assertSame(['Zed'], $this->names(['search' => 'a@example', 'role' => 'fan']));
    }

    public function test_pages_keep_the_filters_and_a_made_up_filter_is_refused(): void
    {
        User::factory()->count(30)->create();

        $page = $this->props(['role' => 'fan', 'page' => 2])['users'];
        $this->assertSame(2, $page['current_page']);
        $this->assertCount(5, $page['data']);
        $this->assertStringContainsString('role=fan', $page['prev_page_url']);

        $this->actingAs($this->admin)->get(route('admin.users', ['sort' => 'password']))->assertSessionHasErrors('sort');
    }

    public function test_an_admin_cannot_remove_their_own_access_or_account(): void
    {
        $this->actingAs($this->admin);
        $this->post(route('admin.users.toggle-admin', $this->admin))->assertSessionHas('error');
        $this->delete(route('admin.users.destroy', $this->admin))->assertSessionHas('error');
        $this->put(route('admin.users.update', $this->admin), [
            'name' => 'Mara', 'email' => 'mara@example.com', 'is_admin' => false, 'is_partner' => false,
            'marketing_consent' => false, 'community_consent' => false, 'terms_agreed' => true,
        ])->assertSessionHasNoErrors();

        $this->admin->refresh();
        $this->assertTrue((bool) $this->admin->is_admin);
        $this->assertSame('Mara', $this->admin->name);
    }

    public function test_an_admin_can_change_someone_elses_access(): void
    {
        $fan = User::factory()->create();

        $this->actingAs($this->admin)->post(route('admin.users.toggle-admin', $fan));
        $this->assertTrue((bool) $fan->refresh()->is_admin);

        $this->actingAs($this->admin)->delete(route('admin.users.destroy', $fan));
        $this->assertModelMissing($fan);
    }
}
