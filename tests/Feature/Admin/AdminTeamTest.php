<?php

namespace Tests\Feature\Admin;

use App\AdminTeam\AdminWorkspace;
use App\Mail\AdminInvitation;
use App\Models\Ad;
use App\Models\News;
use App\Models\SiteSetting;
use App\Models\Tribe;
use App\Models\User;
use App\Services\TournamentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Okjt\Kit\Workspace\CurrentWorkspace;
use Tests\TestCase;

/** Admins working together: roles, invitations, who is online, version history (Dec 2026). */
class AdminTeamTest extends TestCase
{
    use RefreshDatabase;

    private function admin(?string $role = null, array $with = []): User
    {
        $user = User::factory()->admin()->create($with);
        if ($role) {
            $user->setRoleIn(AdminWorkspace::ID, $role);
        }

        return $user->fresh();
    }

    private function beat(User $user, ?string $module = null)
    {
        return $this->actingAs($user)->postJson('/admin/collaboration/heartbeat', ['module' => $module, 'path' => "/admin/$module"])->assertOk();
    }

    private function history(User $user, string $query = ''): array
    {
        return $this->actingAs($user->fresh())->getJson("/admin/revisions$query")->assertOk()->json('data.data');
    }

    // ---- Roles ---------------------------------------------------------------

    public function test_an_admin_from_before_there_were_roles_is_an_owner(): void
    {
        $this->assertSame('owner', $this->admin()->adminRole());
        $this->assertNull(User::factory()->create()->adminRole());
    }

    public function test_a_viewer_opens_every_page_but_changes_nothing(): void
    {
        $viewer = $this->admin('viewer');
        $this->actingAs($viewer)->get(route('admin.news.index'))->assertOk();

        $this->from('/admin/news')->post(route('admin.news.store'), ['title' => 'Mine', 'content' => 'x'], ['X-Inertia' => 'true'])
            ->assertRedirect('/admin/news')->assertSessionHas('error');
        $this->postJson(route('admin.news.store'), ['title' => 'Mine', 'content' => 'x'])->assertForbidden();
        $this->assertSame(0, News::count());

        // Their own account, and saying where they are, still work.
        $this->beat($viewer, 'news');
        $this->put(route('admin.profile.update'), ['name' => 'New Name', 'email' => $viewer->email])->assertSessionMissing('error');
        $this->assertSame('New Name', $viewer->fresh()->name);
    }

    public function test_a_viewer_does_not_manage_tribes_on_the_fans_pages_either(): void
    {
        $tribe = Tribe::create(['name' => 'Gor', 'created_by' => User::factory()->create()->id, 'privacy' => 'public']);

        $this->assertFalse($tribe->canBeManagedBy($this->admin('viewer')));
        $this->assertTrue($tribe->canBeManagedBy($this->admin('editor')));

        $this->actingAs($this->admin('viewer'))->delete(route('fan.tribes.destroy', $tribe));
        $this->assertModelExists($tribe);
    }

    public function test_only_an_owner_decides_who_is_an_admin(): void
    {
        [$editor, $owner, $fan] = [$this->admin('editor'), $this->admin(), User::factory()->create()];
        $this->actingAs($editor);

        $this->post(route('admin.users.toggle-admin', $fan))->assertSessionHas('error');
        $this->put(route('admin.users.update', $fan), ['name' => 'F', 'email' => $fan->email, 'is_admin' => true])->assertSessionHas('error');
        // Changing an owner's email would be a way into their account.
        $this->put(route('admin.users.update', $owner), ['name' => 'O', 'email' => 'mine@evil.test'])->assertSessionHas('error');
        $this->delete(route('admin.users.destroy', $owner))->assertSessionHas('error');
        $this->postJson('/admin/collaborators/invite', ['name' => 'A', 'email' => 'a@b.test'])->assertForbidden();
        $this->patchJson("/admin/collaborators/{$editor->id}/role", ['role' => 'owner'])->assertForbidden();
        $this->deleteJson("/admin/collaborators/{$owner->id}")->assertForbidden();

        $this->assertFalse($fan->fresh()->is_admin);
        $this->assertSame($owner->email, $owner->fresh()->email);
        $this->assertSame('editor', $editor->fresh()->adminRole());

        // An editor still looks after everyone else.
        $this->put(route('admin.users.update', $fan), ['name' => 'Renamed', 'email' => $fan->email, 'is_admin' => false])->assertSessionHas('success');
    }

    public function test_there_is_always_an_owner(): void
    {
        $owner = $this->admin();
        $this->admin('editor');
        $this->actingAs($owner);

        $this->patchJson("/admin/collaborators/{$owner->id}/role", ['role' => 'viewer'])->assertStatus(422);
        $this->deleteJson("/admin/collaborators/{$owner->id}")->assertStatus(422);
        $this->assertSame('owner', $owner->fresh()->adminRole());
    }

    public function test_removing_someone_takes_away_the_admin_and_their_role(): void
    {
        $viewer = $this->admin('viewer');
        $this->actingAs($this->admin())->deleteJson("/admin/collaborators/{$viewer->id}")->assertOk();

        $this->assertFalse($viewer->fresh()->is_admin);
        $this->assertSame(0, DB::table('workspace_members')->where('user_id', $viewer->id)->count());
        $this->actingAs($viewer->fresh())->get(route('admin.dashboard'))->assertForbidden();
    }

    // ---- Invitations -----------------------------------------------------------

    public function test_an_invited_person_sets_a_password_and_signs_in(): void
    {
        config(['mail.default' => 'array']);
        Mail::fake();
        $link = $this->actingAs($this->admin())
            ->postJson('/admin/collaborators/invite', ['name' => 'Amina', 'email' => 'amina@team.test', 'role' => 'viewer', 'message' => 'Hi'])
            ->assertCreated()->assertJsonPath('data.emailed', true)->json('data.invite_link');
        Mail::assertSent(AdminInvitation::class, fn ($mail) => $mail->hasTo('amina@team.test') && str_contains($mail->render(), 'Open the invitation'));

        auth()->logout();
        $this->get($link)->assertOk();
        parse_str(parse_url($link, PHP_URL_QUERY), $query);
        $send = fn (string $password) => $this->postJson('/admin-invite', [...$query, 'password' => $password, 'password_confirmation' => $password]);
        $send('a-good-password')->assertOk();

        $amina = User::firstWhere('email', 'amina@team.test');
        $this->assertTrue(Hash::check('a-good-password', $amina->password));
        $this->assertSame('viewer', $amina->adminRole());
        $this->assertGuest();
        $this->actingAs($amina)->get(route('admin.dashboard'))->assertOk();

        // The link works once.
        auth()->logout();
        $send('another-password')->assertStatus(422);
    }

    public function test_the_link_is_shown_when_no_mail_can_go_out(): void
    {
        config(['mail.default' => 'log']);
        $this->actingAs($this->admin())->postJson('/admin/collaborators/invite', ['name' => 'A', 'email' => 'a@team.test'])
            ->assertCreated()->assertJsonPath('data.emailed', false);
    }

    public function test_an_ordinary_password_reset_link_is_not_an_invitation(): void
    {
        $fan = User::factory()->create();
        DB::table('password_reset_tokens')->insert(['email' => $fan->email, 'token' => Hash::make('secret'), 'created_at' => now()->subDays(2)]);

        $this->postJson('/admin-invite', ['email' => $fan->email, 'token' => 'secret', 'password' => 'new-password', 'password_confirmation' => 'new-password'])
            ->assertStatus(422);
    }

    // ---- Who is online ---------------------------------------------------------

    public function test_admins_see_each_other_and_where_they_are(): void
    {
        [$a, $b] = [$this->admin(with: ['name' => 'Amina']), $this->admin(with: ['name' => 'Baraka'])];
        $this->beat($a, 'news');

        $this->beat($b)->assertJsonPath('data.presence.0.name', 'Amina')->assertJsonPath('data.presence.0.current_module', 'news');
        $this->travel(2)->minutes();
        $this->beat($b)->assertJsonPath('data.presence', []);

        $this->actingAs(User::factory()->create())->postJson('/admin/collaboration/heartbeat')->assertForbidden();
    }

    // ---- Version history ---------------------------------------------------------

    public function test_a_change_is_recorded_counted_for_the_others_and_restored(): void
    {
        [$a, $b] = [$this->admin(with: ['name' => 'Amina']), $this->admin()];
        $this->beat($b);
        $this->travel(1)->minutes();

        $this->actingAs($a)->post(route('admin.news.store'), ['title' => 'First', 'content' => 'One']);
        $news = News::sole();
        $this->put(route('admin.news.update', $news), ['title' => 'Second', 'content' => 'One']);

        $this->beat($b)->assertJsonPath('data.badges.news', 2);
        $this->beat($a)->assertJsonPath('data.badges', []);
        $this->travel(1)->seconds();
        $this->beat($b, 'news')->assertJsonPath('data.badges', []);

        [$edit, $create] = $this->history($b, '?module=news');
        $this->assertSame(['Amina', 'updated', [['field' => 'title', 'before' => 'First', 'after' => 'Second']]],
            [$edit['user']['name'], $edit['action'], $edit['changes']]);

        $this->postJson("/admin/revisions/{$create['id']}/restore")->assertOk();
        $this->assertSame('First', $news->fresh()->title);
        $this->assertNull(CurrentWorkspace::id());
    }

    public function test_a_deleted_article_comes_back_with_its_picture(): void
    {
        Storage::fake('public');
        $admin = $this->admin();
        $this->actingAs($admin)->post(route('admin.news.store'), ['title' => 'Kept', 'content' => 'x', 'image' => UploadedFile::fake()->image('a.jpg', 40, 40)]);
        $news = News::sole();
        $this->delete(route('admin.news.destroy', $news));
        $this->assertSame(0, News::count());

        $this->postJson('/admin/revisions/'.$this->history($admin)[0]['id'].'/restore')->assertOk();
        $this->assertSame([$news->id, 'Kept', $news->image], array_values(News::sole()->only('id', 'title', 'image')));
        Storage::disk('public')->assertExists($news->image);
    }

    public function test_restoring_an_ad_keeps_its_clicks(): void
    {
        $admin = $this->admin();
        $ad = Ad::create(['title' => 'Old', 'ad_type' => 'banner', 'image_url' => 'ads/x.webp', 'clicks' => 3]);
        $this->actingAs($admin)->put(route('admin.ads.update', $ad), ['title' => 'New', 'ad_type' => 'banner']);
        $ad->fresh()->update(['clicks' => 90, 'title' => 'Newer']);

        $this->postJson('/admin/revisions/'.$this->history($admin)[0]['id'].'/restore')->assertOk();
        $this->assertSame(['New', 90], [$ad->fresh()->title, $ad->fresh()->clicks]);
    }

    public function test_a_restored_tournament_setting_shows_at_once(): void
    {
        $admin = $this->admin();
        $save = fn (string $tagline) => $this->actingAs($admin)->post(route('admin.tournaments.update', 'afcon_2027'), ['tagline' => $tagline]);
        $tagline = fn () => app(TournamentService::class)->get('afcon_2027')['tagline'];
        $save('One');
        $save('Two');
        $this->assertSame('Two', $tagline());

        $first = collect($this->history($admin, '?module=tournaments'))->firstWhere('action', 'created');
        $this->postJson("/admin/revisions/{$first['id']}/restore")->assertOk();
        $this->assertSame('One', $tagline());
    }

    public function test_a_deleted_setting_that_was_set_again_is_not_overwritten(): void
    {
        $admin = $this->admin();
        $key = ['key' => 'stadium_image_moi-kasarani', 'type' => 'text', 'group' => 'stadium'];
        $this->actingAs($admin)->post(route('admin.content.settings.update'), [...$key, 'value' => '/a.webp']);
        $this->post(route('admin.content.stadium-images.reset'), ['slug' => 'moi-kasarani', 'tournament_id' => 'afcon_2027']);
        $deleted = $this->history($admin)[0];
        $this->assertSame('deleted', $deleted['action']);
        $this->post(route('admin.content.settings.update'), [...$key, 'value' => '/b.webp']);

        $this->postJson("/admin/revisions/{$deleted['id']}/restore")->assertStatus(422);
        $this->assertSame('/b.webp', SiteSetting::get($key['key']));
    }

    public function test_only_what_an_admin_saves_is_recorded_and_a_viewer_cannot_restore(): void
    {
        News::create(['title' => 'Seeded', 'content' => 'x']);
        $this->assertDatabaseCount('revisions', 0);

        $this->actingAs($this->admin())->post(route('admin.news.store'), ['title' => 'Mine', 'content' => 'x']);
        $viewer = $this->admin('viewer');
        $id = $this->history($viewer)[0]['id'];
        $this->postJson("/admin/revisions/$id/restore")->assertForbidden();

        $this->actingAs(User::factory()->partner()->create())->getJson('/admin/revisions')->assertForbidden();
    }

    public function test_the_history_outlives_the_account_that_made_it(): void
    {
        $gone = $this->admin();
        $this->actingAs($gone)->post(route('admin.news.store'), ['title' => 'Mine', 'content' => 'x']);
        $gone->delete();

        $this->assertNull($this->history($this->admin())[0]['user']);
    }
}
