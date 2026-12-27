<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Tribe;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The records the admin's header search finds beside the pages: people,
 * partners, tournaments and tribes. Links are paths, not addresses with a
 * host, because the kit's search opens them through its own router.
 */
class SearchController extends Controller
{
    private const PER_GROUP = 5;

    public function __invoke(Request $request): JsonResponse
    {
        $q = trim($request->validate(['q' => ['nullable', 'string', 'max:100']])['q'] ?? '');
        if (mb_strlen($q) < 2) {
            return response()->json(['results' => []]);
        }

        $people = User::query()
            ->where(fn ($w) => $w->where('name', 'like', "%{$q}%")->orWhere('email', 'like', "%{$q}%"))
            ->orderBy('name')
            ->limit(self::PER_GROUP)
            ->get()
            ->map(fn (User $user) => [
                'to' => route('admin.users', ['search' => $user->email], false),
                'title' => $user->name,
                'text' => $user->email,
                'group' => 'People',
                'icon' => 'fa-user',
            ]);

        $partners = User::query()
            ->where('is_partner', true)
            ->whereHas('partnerProfile', fn ($w) => $w->where('display_name', 'like', "%{$q}%"))
            ->with('partnerProfile')
            ->limit(self::PER_GROUP)
            ->get()
            ->map(fn (User $user) => [
                'to' => route('admin.partners.edit', $user, false),
                'title' => $user->partnerProfile->display_name,
                'text' => $user->email,
                'group' => 'Partners',
                'icon' => 'fa-handshake',
            ]);

        $tournaments = collect(config('tournaments.tournaments'))
            ->filter(fn ($t) => str_contains(mb_strtolower($t['name'].' '.($t['short_name'] ?? '')), mb_strtolower($q)))
            ->take(self::PER_GROUP)
            ->map(fn ($t, $id) => [
                'to' => route('admin.tournaments.edit', $id, false),
                'title' => $t['name'],
                'group' => 'Tournaments',
                'icon' => 'fa-trophy',
            ])
            ->values();

        $tribes = Tribe::query()
            ->where('name', 'like', "%{$q}%")
            ->orderBy('name')
            ->limit(self::PER_GROUP)
            ->get()
            ->map(fn (Tribe $tribe) => [
                'to' => route('admin.tribes.show', $tribe, false),
                'title' => $tribe->name,
                'group' => 'Tribes',
                'icon' => 'fa-layer-group',
            ]);

        return response()->json(['results' => $people->concat($partners)->concat($tournaments)->concat($tribes)->values()]);
    }
}
