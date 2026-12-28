<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;

/**
 * Stop a deploy that would remove a file the saved content still uses.
 *
 * Searching the code cannot show that a file under `public/assets` is unused:
 * an admin or a partner may have saved its path in a setting, a listing or a
 * profile. This compares the release on the server with the new one, and looks
 * for each file that went away in every text column of the database.
 *
 * Only files the live release still has are looked at, so a path that was
 * already broken never blocks a deploy.
 *
 * The output ends up in a public build log: it names the column and the file,
 * and never prints a stored value.
 */
class CheckRemovedAssets extends Command
{
    protected $signature = 'tfe:check-removed-assets
        {live : The public directory of the release that is live now}
        {--new= : The public directory of the new release (default: this one)}';

    protected $description = 'Fail when a removed public/assets file is still used by saved content';

    /** Working tables: nothing a page draws an image from. */
    private const SKIP_TABLES = [
        'cache', 'cache_locks', 'failed_jobs', 'job_batches', 'jobs',
        'migrations', 'password_reset_tokens', 'sessions',
    ];

    private const TEXT_TYPES = [
        'char', 'varchar', 'tinytext', 'text', 'mediumtext', 'longtext', 'json',
    ];

    public function handle(): int
    {
        $live = rtrim($this->argument('live'), '/');
        $new = rtrim($this->option('new') ?: public_path(), '/');

        if (! is_dir("{$live}/assets")) {
            $this->info('No live release to compare with.');

            return self::SUCCESS;
        }

        $removed = array_values(array_diff($this->assets($live), $this->assets($new)));

        if ($removed === []) {
            $this->info('No asset files were removed.');

            return self::SUCCESS;
        }

        $used = $this->stillUsed($removed);

        foreach ($used as $line) {
            $this->error($line);
        }

        if ($used !== []) {
            return self::FAILURE;
        }

        $this->info(count($removed).' asset file(s) removed; no saved content uses them.');

        return self::SUCCESS;
    }

    /** @return list<string> paths like `assets/img/x.jpg` */
    private function assets(string $public): array
    {
        if (! is_dir("{$public}/assets")) {
            return [];
        }

        return array_map(
            fn ($file) => 'assets/'.str_replace('\\', '/', $file->getRelativePathname()),
            File::allFiles("{$public}/assets")
        );
    }

    /**
     * @param  list<string>  $removed
     * @return list<string>
     */
    private function stillUsed(array $removed): array
    {
        $used = [];

        foreach (Schema::getTables(Schema::getCurrentSchemaName()) as $table) {
            if (in_array($table['name'], self::SKIP_TABLES, true)) {
                continue;
            }

            foreach (Schema::getColumns($table['name']) as $column) {
                if (! in_array(strtolower($column['type_name']), self::TEXT_TYPES, true)) {
                    continue;
                }

                // Only `assets`, without the slash: JSON stores it as `\/`.
                $values = DB::table($table['name'])
                    ->where($column['name'], 'like', '%assets%')
                    ->distinct()
                    ->pluck($column['name']);

                foreach ($values as $value) {
                    $value = str_replace('\\/', '/', (string) $value);
                    $decoded = rawurldecode($value);

                    foreach ($removed as $path) {
                        if (str_contains($value, $path) || str_contains($decoded, $path)) {
                            $used["{$table['name']}.{$column['name']} still uses {$path}"] = true;
                        }
                    }
                }
            }
        }

        return array_keys($used);
    }
}
