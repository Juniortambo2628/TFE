<?php

namespace App\AdminTeam;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Arr;
use Okjt\Kit\Revisions\Revision as KitRevision;
use Okjt\Kit\Workspace\CurrentWorkspace;

/**
 * The admin's version history (okjt.revisions.model). Only what is saved from
 * the admin is recorded: seeders, scheduled jobs and visitors are not.
 *
 * Give RecordsRevisions only to a model nobody but an admin writes. Partners
 * edit their own listings and profile, and fans their tribes, so going back
 * to an admin's older version would undo work the history never saw.
 */
class Revision extends KitRevision
{
    public static function record(Model $model, string $action): ?KitRevision
    {
        if (! CurrentWorkspace::id()) {
            return null;
        }

        $revision = parent::record($model, $action);

        // Counts the site keeps (an ad's clicks) are not part of a version:
        // restoring one must not wind them back.
        if ($revision?->after && $ignored = $model->revisionIgnored()) {
            $revision->after = json_encode(Arr::except($revision->afterData(), $ignored));
            $revision->saveQuietly();
        }

        return $revision;
    }
}
