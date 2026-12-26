<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CompleteProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_agreeing_to_the_terms_is_recorded(): void
    {
        $user = User::factory()->create(['team_support' => null, 'terms_agreed' => false]);

        $this->actingAs($user)->post(route('register.complete.store'), ['team_support' => 'Kenya'])
            ->assertSessionHasErrors('terms_agreed');
        $this->assertFalse((bool) $user->fresh()->terms_agreed);

        $this->post(route('register.complete.store'), ['team_support' => 'Kenya', 'terms_agreed' => true])
            ->assertRedirect();
        $this->assertTrue((bool) $user->fresh()->terms_agreed);
    }
}
