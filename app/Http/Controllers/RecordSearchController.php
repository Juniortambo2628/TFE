<?php

namespace App\Http\Controllers;

use App\Support\RecordSearch;
use App\Traits\ResolvesTournament;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The header search's records for a fan, a school or a partner. What each finds follows the account, not the address. */
class RecordSearchController extends Controller
{
    use ResolvesTournament;

    public function __invoke(Request $request): JsonResponse
    {
        $q = trim($request->validate(['q' => ['nullable', 'string', 'max:100']])['q'] ?? '');

        return response()->json([
            'results' => (new RecordSearch($request->user(), $q))->results($this->activeTournamentId()),
        ]);
    }
}
