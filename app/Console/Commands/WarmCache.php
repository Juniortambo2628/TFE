<?php

namespace App\Console\Commands;

use App\Services\FixtureService;
use App\Services\StadiumImageService;
use App\Services\TournamentService;
use Illuminate\Console\Command;

/**
 * Fills the cache the public pages read, so that no visitor waits for it.
 *
 * Tournament data comes from Wikipedia and takes 20 seconds or more to build
 * from nothing. The deploy runs this before a release goes live; until then
 * the first person to open the site paid for it.
 */
class WarmCache extends Command
{
    protected $signature = 'tfe:warm-cache';

    protected $description = 'Build the tournament, stadium and fixture caches before anyone asks for them';

    public function handle(TournamentService $tournaments, StadiumImageService $stadiums, FixtureService $fixtures): int
    {
        // The default tournament is the one the home page shows: do it first,
        // so that it is ready even if the rest runs out of time.
        $ids = array_unique([
            config('tournaments.default'),
            ...array_column($tournaments->all(), 'id'),
        ]);

        $failed = false;

        foreach ($ids as $id) {
            $start = microtime(true);

            try {
                $data = $tournaments->get($id);
                $stadiums->lookup($id);
                $matches = count($fixtures->getFixtures($id));
            } catch (\Throwable $e) {
                report($e);
                $this->error("{$id}: ".$e::class);
                $failed = true;

                continue;
            }

            $this->line(sprintf(
                '%s: %d venues, %d teams, %d matches (%.1fs)',
                $id, count($data['venues'] ?? []), count($data['teams'] ?? []), $matches, microtime(true) - $start,
            ));
        }

        return $failed ? self::FAILURE : self::SUCCESS;
    }
}
