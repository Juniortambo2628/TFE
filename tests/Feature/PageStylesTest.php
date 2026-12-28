<?php

namespace Tests\Feature;

use App\Models\InstitutionProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

/** Every page takes one stylesheet set (Dec 2026). */
class PageStylesTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_pages_load_the_shared_styles(): void
    {
        foreach (['/', '/about', '/partners', '/for-fans', '/login', '/register', '/register/institution', '/forgot-password'] as $path) {
            $this->assertSharedStyles($this->get($path)->assertOk()->getContent(), $path);
        }
    }

    public function test_the_simulated_bank_loads_the_shared_styles(): void
    {
        $this->actingAs(User::factory()->create());

        $this->assertSharedStyles($this->get(URL::signedRoute('sandbox-bank.onboard', ['name' => 'Fan']))->assertOk()->getContent(), 'bank');
    }

    public function test_every_role_dashboard_loads_the_shared_styles(): void
    {
        $institution = User::factory()->create(['account_type' => 'institution']);
        InstitutionProfile::create([
            'user_id' => $institution->id, 'institution_name' => 'Test School',
            'institution_type' => 'school', 'country' => 'Kenya', 'official_role' => 'Head',
        ]);

        foreach ([
            'fan.dashboard' => User::factory()->create(),
            'partner.dashboard' => User::factory()->partner()->create(['partner_type' => 'travel_agent']),
            'admin.dashboard' => User::factory()->create(['is_admin' => true]),
            'institution.dashboard' => $institution,
        ] as $route => $user) {
            $this->assertSharedStyles($this->actingAs($user)->get(route($route))->assertOk()->getContent(), $route);
        }
    }

    /** Both Bootstrap sheets, from files that exist, and nothing of the old template. */
    private function assertSharedStyles(string $html, string $page): void
    {
        preg_match_all('/<link rel="stylesheet" href="[^"]*\/(assets\/bootstrap\/[\w-]+\.css)\?v=\d+"/', $html, $sheets);

        $this->assertSame(['assets/bootstrap/bootstrap-utilities.css', 'assets/bootstrap/bootstrap-grid.css'], $sheets[1], $page);
        foreach ($sheets[1] as $sheet) {
            $this->assertFileExists(public_path($sheet));
        }
        $this->assertStringNotContainsString('new-landing-template', $html, $page);
    }
}
