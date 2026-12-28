<?php

namespace Tests\Feature;

use App\Models\InstitutionProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Each page starts with its own stylesheet set (Dec 2026). */
class ShellStylesTest extends TestCase
{
    use RefreshDatabase;

    private const LANDING = '/ href="[^"]*new-landing-template\/assets\/css\/styles\.css"/';

    private const UTILITIES = '/ href="[^"]*bootstrap-utilities\.css(\?v=\d+)?"/';

    public function test_a_public_page_loads_the_landing_styles_only(): void
    {
        $html = $this->get('/login')->assertOk()->getContent();

        $this->assertMatchesRegularExpression(self::LANDING, $html);
        $this->assertDoesNotMatchRegularExpression(self::UTILITIES, $html);
    }

    public function test_a_page_on_the_site_kit_keeps_the_landing_styles_off(): void
    {
        foreach (['/', '/about', '/partners', '/for-fans'] as $path) {
            $html = $this->get($path)->assertOk()->getContent();

            $this->assertDoesNotMatchRegularExpression(self::LANDING, $html, $path);
            $this->assertMatchesRegularExpression(self::UTILITIES, $html, $path);
        }
    }

    public function test_every_role_dashboard_loads_the_dashboard_styles_only(): void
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
            $html = $this->actingAs($user)->get(route($route))->assertOk()->getContent();

            $this->assertDoesNotMatchRegularExpression(self::LANDING, $html, $route);
            $this->assertMatchesRegularExpression(self::UTILITIES, $html, $route);
        }
    }

    public function test_the_client_and_the_server_agree_on_what_a_dashboard_is(): void
    {
        $client = file_get_contents(resource_path('js/lib/shellStyles.js'));
        $server = file_get_contents(resource_path('views/app.blade.php'));
        preg_match('/SITE_KIT_PAGES = (\[[^\]]*\])/', $client, $siteKit);

        foreach (["['Fan', 'Admin', 'Partner', 'Institution']", $siteKit[1]] as $list) {
            $this->assertStringContainsString($list, $client);
            $this->assertStringContainsString($list, $server);
        }
    }
}
