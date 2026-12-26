<?php

namespace App\Console\Commands;

use App\Http\Controllers\QuoteDocumentController;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Moves partner quote documents from public to private storage, same path
 * (Dec 2026), so nothing in the database changes. Runs on every deploy;
 * finds nothing once they have moved.
 */
class MoveQuoteDocuments extends Command
{
    protected $signature = 'tfe:move-quote-documents';

    protected $description = 'Move partner quote documents out of public storage';

    public function handle(): int
    {
        [$public, $private] = [Storage::disk('public'), Storage::disk('local')];
        $moved = $failed = 0;

        foreach ($public->allFiles(QuoteDocumentController::FOLDER) as $path) {
            $stream = $public->readStream($path);
            $ok = $stream && $private->put($path, $stream) && $private->size($path) === $public->size($path);
            if (is_resource($stream)) {
                fclose($stream);
            }

            if ($ok) {
                $public->delete($path);
                $moved++;
            } else {
                $this->error("could not move {$path}");
                $failed++;
            }
        }

        $this->info("{$moved} quote document(s) moved to private storage.");

        return $failed ? self::FAILURE : self::SUCCESS;
    }
}
