<?php

namespace Tests\Feature\Admin;

use App\AdminTeam\AdminWorkspace;
use App\AdminTeam\Comment;
use App\Models\ContactMessage;
use App\Models\News;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/** Comments between admins on a record (Dec 2026). */
class AdminCommentsTest extends TestCase
{
    use RefreshDatabase;

    private News $news;

    protected function setUp(): void
    {
        parent::setUp();
        $this->news = News::create(['title' => 'Kick-off', 'content' => 'x']);
    }

    private function admin(string $name = 'Amina', string $role = 'owner'): User
    {
        $user = User::factory()->admin()->create(['name' => $name]);
        $user->setRoleIn(AdminWorkspace::ID, $role);

        return $user->fresh();
    }

    private function say(User $who, string $body, array $with = [])
    {
        return $this->actingAs($who)->postJson('/admin/comments', ['on' => 'news', 'id' => $this->news->id, 'body' => $body, ...$with]);
    }

    private function read(User $who): array
    {
        return $this->actingAs($who)->getJson("/admin/comments?on=news&id={$this->news->id}")->assertOk()->json('data');
    }

    public function test_admins_talk_about_a_record(): void
    {
        [$a, $b] = [$this->admin(), $this->admin('Baraka', 'editor')];
        $first = $this->say($a, 'Is the date right?')->assertCreated()->json('data.id');
        $this->say($b, 'Yes', ['parent_id' => $first])->assertCreated();

        $data = $this->read($b);
        $this->assertSame('Kick-off', $data['name']);
        $this->assertSame([['id' => $a->id, 'name' => 'Amina']], $data['people']);
        $this->assertSame(['Is the date right?', 'Amina', false], [$data['comments'][0]['body'], $data['comments'][0]['author']['name'], $data['comments'][0]['may_edit']]);
        $this->assertSame(['Yes', true], [$data['comments'][0]['replies'][0]['body'], $data['comments'][0]['replies'][0]['may_edit']]);
        $this->getJson('/admin/comments/counts?on=news')->assertExactJson(['success' => true, 'message' => 'Success', 'data' => [(string) $this->news->id => 2]]);
    }

    public function test_those_picked_and_those_in_the_conversation_are_told(): void
    {
        [$a, $b, $c] = [$this->admin(), $this->admin('Baraka'), $this->admin('Chege')];
        $fan = User::factory()->create();
        $this->say($a, 'Look', ['tell' => [$b->id, $a->id, $fan->id]]);
        $this->assertSame([0, 1, 0, 0], array_map(fn ($u) => $u->notifications()->count(), [$a, $b, $c, $fan]));

        $this->say($b, 'Seen');
        $bell = $a->notifications()->sole()->data;
        $this->assertSame(['Baraka commented on “Kick-off”', 'Seen'], [$bell['title'], $bell['body']]);
        $this->assertStringEndsWith("/admin/news?comments={$this->news->id}", $bell['action_url']);

        // No longer an admin: no longer told.
        $b->update(['is_admin' => false]);
        $this->say($a, 'And now?');
        $this->assertSame(1, $b->notifications()->count());
    }

    public function test_only_its_author_changes_a_comment_and_an_owner_may_delete_it(): void
    {
        [$owner, $a, $b] = [$this->admin('Owner'), $this->admin('Amina', 'editor'), $this->admin('Baraka', 'editor')];
        $id = $this->say($a, 'Mine')->json('data.id');

        $this->actingAs($b)->patchJson("/admin/comments/$id", ['body' => 'Not mine'])->assertForbidden();
        $this->deleteJson("/admin/comments/$id")->assertForbidden();
        $this->actingAs($owner)->patchJson("/admin/comments/$id", ['body' => 'Not mine'])->assertForbidden();
        $this->actingAs($a)->patchJson("/admin/comments/$id", ['body' => 'Still mine'])->assertOk()->assertJsonPath('data.edited', true);
        $this->say($b, 'Reply', ['parent_id' => $id]);
        $this->actingAs($owner)->deleteJson("/admin/comments/$id")->assertOk();
        $this->assertSame(0, Comment::count());
    }

    public function test_a_viewer_reads_and_nobody_else_does(): void
    {
        $this->say($this->admin(), 'Between us');
        $viewer = $this->admin('Viewer', 'viewer');
        $this->assertCount(1, $this->read($viewer)['comments']);
        $this->say($viewer, 'No')->assertForbidden();

        foreach ([User::factory()->create(), User::factory()->partner()->create()] as $user) {
            $this->actingAs($user)->getJson("/admin/comments?on=news&id={$this->news->id}")->assertForbidden();
            $this->say($user, 'No')->assertForbidden();
        }
    }

    public function test_a_comment_is_about_something_that_is_there(): void
    {
        $admin = $this->admin();
        $this->actingAs($admin);
        $this->postJson('/admin/comments', ['on' => 'news', 'id' => 999, 'body' => 'x'])->assertNotFound();
        $this->postJson('/admin/comments', ['on' => 'users', 'id' => 1, 'body' => 'x'])->assertStatus(422);
        // A fan is not a partner; a tournament is known by its word.
        $this->postJson('/admin/comments', ['on' => 'partners', 'id' => User::factory()->create()->id, 'body' => 'x'])->assertNotFound();
        $this->postJson('/admin/comments', ['on' => 'tournaments', 'id' => 'afcon_2027', 'body' => 'x'])->assertCreated();
        $this->postJson('/admin/comments', ['on' => 'tournaments', 'id' => 'nope', 'body' => 'x'])->assertNotFound();

        // A reply stays on the record, one level deep.
        $id = $this->say($admin, 'One')->json('data.id');
        $reply = $this->say($admin, 'Two', ['parent_id' => $id])->json('data.id');
        $this->say($admin, 'Three', ['parent_id' => $reply])->assertStatus(422);
        $this->postJson('/admin/comments', ['on' => 'tournaments', 'id' => 'afcon_2027', 'body' => 'x', 'parent_id' => $id])->assertStatus(422);
    }

    public function test_comments_go_with_a_record_that_cannot_come_back(): void
    {
        $admin = $this->admin();
        $message = ContactMessage::create(['name' => 'Fan', 'email' => 'f@x.test', 'subject' => 'Hi', 'message' => 'x']);
        $this->actingAs($admin)->postJson('/admin/comments', ['on' => 'messages', 'id' => $message->id, 'body' => 'I will answer'])->assertCreated();
        $this->say($admin, 'Keep');

        $message->delete();
        $this->news->delete();
        // An article can be restored from the history, and its comments with it.
        $this->assertSame(['news'], Comment::pluck('subject_type')->all());
    }

    public function test_every_subject_has_its_page(): void
    {
        $this->actingAs($this->admin());
        foreach (Comment::SUBJECTS as $type => $subject) {
            $this->assertTrue(Route::has($subject['route']), $type);
            $this->get(route($subject['route'], ['comments' => 1]))->assertOk();
            $this->assertStringContainsString("on=\"$type\"", implode('', array_map('file_get_contents', glob(resource_path('js/Pages/Admin/*.jsx')))));
        }
    }
}
