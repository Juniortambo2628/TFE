<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Takes files a browser would run as a page out of the public uploads folder
 * (Dec 2026). Uploads can no longer be stored that way; this deals with any
 * that already were. Files are MOVED to the private disk, never deleted, and
 * an ordinary SVG picture is left alone. Runs on every deploy.
 */
class QuarantineUploads extends Command
{
    protected $signature = 'tfe:quarantine-uploads {--dry-run : List the files without moving them}';

    protected $description = 'Move uploaded files that a browser would run as a page out of public storage';

    private const PAGES = ['html', 'htm', 'xhtml', 'xht', 'shtml', 'xml', 'xsl', 'xslt', 'mht', 'mhtml', 'js', 'mjs', 'php', 'phtml', 'phar', 'swf'];

    public function handle(): int
    {
        $public = Storage::disk('public');
        $moved = 0;

        foreach ($public->allFiles() as $path) {
            $extension = strtolower(pathinfo($path, PATHINFO_EXTENSION));
            $active = in_array($extension, self::PAGES, true)
                || (in_array($extension, ['svg', 'svgz'], true) && $this->isActiveSvg($extension, (string) $public->get($path)));

            if (! $active) {
                continue;
            }

            $this->warn(($this->option('dry-run') ? 'found ' : 'moved ').$path);
            $moved++;

            if (! $this->option('dry-run')) {
                $stream = $public->readStream($path);
                if (Storage::disk('local')->put('quarantine/'.$path, $stream)) {
                    $public->delete($path);
                } else {
                    $this->error("could not move {$path}");
                }
                if (is_resource($stream)) {
                    fclose($stream);
                }
            }
        }

        $this->info("{$moved} file(s) ".($this->option('dry-run') ? 'found' : 'moved to storage/app/private/quarantine').'.');

        return self::SUCCESS;
    }

    /** Anything but a plain picture: scripts, event handlers, embedded pages, or not SVG at all. */
    private function isActiveSvg(string $extension, string $body): bool
    {
        return $extension === 'svgz'
            || ! preg_match('/<svg[\s>]/i', $body)
            || preg_match('/<\s*(\w+:)?(script|foreignObject|iframe|object|embed)\b|\son\w+\s*=|javascript:|<!ENTITY/i', $body) === 1;
    }
}
