<?php

namespace Tests\Feature\Fan;

use App\Models\Follow;
use App\Models\Message;
use App\Models\Post;
use App\Models\Tribe;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** "Who can see this post" is kept to, everywhere a post is read (Dec 2026). */
class PostVisibilityTest extends TestCase
{
    use RefreshDatabase;

    private User $author;

    private User $stranger;

    private User $follower;

    private User $friend;

    private User $tribemate;

    protected function setUp(): void
    {
        parent::setUp();
        [$this->author, $this->stranger, $this->follower, $this->friend, $this->tribemate] = User::factory()->count(5)->create()->all();

        // Following somebody is not friendship: they have to follow back.
        Follow::create(['follower_id' => $this->follower->id, 'following_id' => $this->author->id]);
        Follow::create(['follower_id' => $this->friend->id, 'following_id' => $this->author->id]);
        Follow::create(['follower_id' => $this->author->id, 'following_id' => $this->friend->id]);

        $tribe = Tribe::create(['name' => 'Crew', 'description' => 'x', 'privacy' => 'public', 'created_by' => $this->author->id]);
        $tribe->addMember($this->author);
        $tribe->addMember($this->tribemate);
    }

    private function makePost(string $visibility, ?int $parent = null, ?User $by = null): Post
    {
        return Post::create(['user_id' => ($by ?? $this->author)->id, 'content' => "secret-{$visibility}", 'visibility' => $visibility, 'parent_post_id' => $parent]);
    }

    private function feedIds(User $as): array
    {
        return array_column($this->actingAs($as)->get(route('fan.feed'))->viewData('page')['props']['posts'], 'id');
    }

    public function test_each_audience_sees_exactly_its_posts(): void
    {
        $public = $this->makePost('public')->id;
        $friends = $this->makePost('friends')->id;
        $tribe = $this->makePost('tribe')->id;

        foreach ([
            [$this->author, [$public, $friends, $tribe]],
            [$this->stranger, [$public]],
            [$this->follower, [$public]],
            [$this->friend, [$public, $friends]],
            [$this->tribemate, [$public, $tribe]],
        ] as [$viewer, $expected]) {
            $this->assertEqualsCanonicalizing($expected, $this->feedIds($viewer));

            foreach ([$public, $friends, $tribe] as $id) {
                $this->actingAs($viewer)->get(route('fan.feed.post.show', $id))
                    ->assertStatus(in_array($id, $expected, true) ? 200 : 404);
            }

            $profile = $this->actingAs($viewer)->get(route('fan.profile.user', $this->author))->viewData('page')['props']['userPosts'] ?? [];
            if ($viewer->isNot($this->author)) {
                $this->assertEqualsCanonicalizing($expected, array_column($profile, 'id'));
            }
        }
    }

    public function test_a_stranger_cannot_act_on_a_post_they_cannot_read(): void
    {
        $post = $this->makePost('friends');
        $this->actingAs($this->stranger);

        $this->post(route('fan.feed.like', $post))->assertNotFound();
        $this->post(route('fan.feed.comment', $post), ['content' => 'x'])->assertNotFound();
        $this->post(route('fan.feed.repost', $post))->assertNotFound();
        $this->post(route('fan.feed.share', $post))->assertNotFound();
        $this->post(route('fan.feed.store'), ['content' => 'x', 'parent_post_id' => $post->id])->assertNotFound();
        $this->post(route('fan.share'), $this->shareTo($post))->assertNotFound();

        $this->assertSame(1, Post::count());
        $this->assertSame(0, Message::count());
    }

    public function test_a_friend_can_read_but_not_pass_on(): void
    {
        $post = $this->makePost('friends');
        $this->actingAs($this->friend);

        $shown = $this->get(route('fan.feed.post.show', $post))->viewData('page')['props']['post'];
        $this->assertFalse($shown['can_share']);

        $this->post(route('fan.feed.like', $post))->assertSessionHas('success');
        $this->post(route('fan.feed.repost', $post))->assertSessionHas('error');
        $this->post(route('fan.share'), $this->shareTo($post))->assertSessionHasErrors('share');

        $this->assertSame(1, Post::count());
        $this->assertSame(0, Message::count());
    }

    public function test_a_reply_is_only_as_visible_as_its_post(): void
    {
        $reply = $this->makePost('public', $this->makePost('friends')->id, $this->friend);

        $this->actingAs($this->stranger)->get(route('fan.feed.post.show', $reply))->assertNotFound();
        $this->actingAs($this->author)->get(route('fan.feed.post.show', $reply))->assertOk();
    }

    public function test_a_public_post_can_still_be_reposted_and_shared(): void
    {
        $post = $this->makePost('public');
        $this->actingAs($this->stranger);

        $this->post(route('fan.feed.repost', $post))->assertSessionHas('success');
        $this->post(route('fan.share'), $this->shareTo($post))->assertSessionHasNoErrors();

        $this->assertSame(1, Message::where('user_id', $this->friend->id)->where('sender_id', $this->stranger->id)->count());
    }

    private function shareTo(Post $post): array
    {
        return ['share_type' => 'post', 'share_id' => $post->id, 'recipients' => [['type' => 'user', 'id' => $this->friend->id]]];
    }
}
