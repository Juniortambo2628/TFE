<?php

namespace App\AdminTeam;

use App\Models\SiteSetting;
use App\Services\TournamentService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Okjt\Kit\Http\Controllers\RevisionController;
use Okjt\Kit\Revisions\Revision as KitRevision;

/** The admin's version history, and going back to a version (the kit's RevisionController). */
class HistoryController extends RevisionController
{
    public function restore(Request $request, KitRevision $revision): JsonResponse
    {
        try {
            $response = parent::restore($request, $revision);
        } catch (UniqueConstraintViolationException) {
            // A deleted setting that has been set again since.
            return $this->errorResponse('There is a newer one in its place. Change that one instead.', 422);
        }

        // Settings are read through caches the editors clear when they save.
        if ($response->isSuccessful() && $revision->subject_type === (new SiteSetting)->getMorphClass()) {
            $tournaments = app(TournamentService::class);
            foreach (array_keys(config('tournaments.tournaments', [])) as $id) {
                $tournaments->clearCache($id);
            }
        }

        return $response;
    }
}
