<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/** An unnamed `throttle:n,m` shares one counter with every other one (Dec 2026). */
class RouteThrottleTest extends TestCase
{
    use RefreshDatabase;

    public function test_every_route_limit_has_its_own_counter(): void
    {
        $unnamed = [];
        foreach (Route::getRoutes() as $route) {
            foreach ($route->gatherMiddleware() as $middleware) {
                if (is_string($middleware) && preg_match('/^throttle:\d+(,\d+)?$/', $middleware)) {
                    $unnamed[] = $route->uri().' → '.$middleware;
                }
            }
        }

        $this->assertSame([], $unnamed);
    }

    public function test_loading_the_planner_does_not_use_up_the_allowance_to_book(): void
    {
        for ($i = 0; $i < 35; $i++) {
            $this->get(route('plan-trip.data'))->assertOk();
        }

        // Refused by validation, not by the limit (30 a minute).
        $this->postJson(route('plan-trip.handoff'), [])->assertStatus(422);
    }
}
