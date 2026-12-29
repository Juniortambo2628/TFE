<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * Admin user directory — Phase D slimmed edition.
 *
 * TFE holds only auth + identity (name, email, roles, consent flags,
 * activity counts). Everything KYC (phone, DOB, address, country) lives
 * on the partner platforms that service the fan.
 */
class UserController extends Controller
{
    /** Changing an admin's email is a way into their account. */
    private const OWNERS_ONLY = 'Only an owner can change another admin’s account.';

    private const SORTS = [
        'newest' => ['created_at', 'desc'],
        'oldest' => ['created_at', 'asc'],
        'name' => ['name', 'asc'],
        'email' => ['email', 'asc'],
    ];

    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'role' => ['nullable', Rule::in(User::KINDS)],
            'email' => ['nullable', Rule::in(['verified', 'unverified'])],
            'sort' => ['nullable', Rule::in(array_keys(self::SORTS))],
        ]);

        $query = User::query()
            ->when($filters['search'] ?? null, fn ($q, $search) => $q->where(fn ($w) => $w
                ->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")))
            ->when($filters['email'] ?? null, fn ($q, $state) => $state === 'verified'
                ? $q->whereNotNull('email_verified_at')
                : $q->whereNull('email_verified_at'));

        // Counted before the role filter: each row of the side panel says how
        // many people picking it would show.
        $counts = ['all' => (clone $query)->count()];
        foreach (User::KINDS as $kind) {
            $counts[$kind] = (clone $query)->ofKind($kind)->count();
        }

        if ($role = $filters['role'] ?? null) {
            $query->ofKind($role);
        }

        [$column, $direction] = self::SORTS[$filters['sort'] ?? 'newest'];

        $users = $query->orderBy($column, $direction)->orderBy('id', $direction)
            ->withCount(['posts', 'predictions', 'followers', 'eventRsvps'])
            ->paginate(25)
            ->withQueryString()
            ->through(fn ($user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'bio' => $user->bio,
                'kind' => $user->kind(),
                'is_admin' => (bool) $user->is_admin,
                'is_partner' => (bool) $user->is_partner,
                'team_support' => $user->team_support,
                'email_verified_at' => $user->email_verified_at,
                'created_at' => $user->created_at->toISOString(),
                'posts_count' => $user->posts_count,
                'predictions_count' => $user->predictions_count,
                'followers_count' => $user->followers_count,
                'events_count' => $user->event_rsvps_count,
                'marketing_consent' => (bool) $user->marketing_consent,
                'community_consent' => (bool) $user->community_consent,
                'terms_agreed' => (bool) $user->terms_agreed,
            ]);

        $stats = [
            'total' => User::count(),
            'today' => User::whereDate('created_at', today())->count(),
            'unverified' => User::whereNull('email_verified_at')->count(),
        ];

        return Inertia::render('Admin/Users', [
            'users' => $users,
            'stats' => $stats,
            'counts' => $counts,
            'filters' => (object) array_filter($filters),
        ]);
    }

    public function update(Request $request, User $user)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email,'.$user->id,
            'team_support' => 'nullable|string|max:255',
            'bio' => 'nullable|string|max:1000',
            'is_admin' => 'boolean',
            'is_partner' => 'boolean',
            'marketing_consent' => 'boolean',
            'community_consent' => 'boolean',
            'terms_agreed' => 'boolean',
        ]);

        // Nobody can lock themselves out of the admin.
        if ($user->is($request->user())) {
            unset($validated['is_admin']);
        } elseif (! $request->user()->isAdminOwner() && ($user->is_admin || ($validated['is_admin'] ?? false))) {
            return back()->with('error', self::OWNERS_ONLY);
        }

        $user->update($validated);

        return back()->with('success', 'User updated successfully');
    }

    public function toggleAdmin(Request $request, User $user)
    {
        if ($user->is($request->user())) {
            return back()->with('error', 'You cannot change your own admin access. Ask another admin.');
        }

        $user->update(['is_admin' => ! $user->is_admin]);

        return back()->with('success', $user->is_admin ? 'User promoted to admin' : 'Admin privileges removed');
    }

    public function destroy(Request $request, User $user)
    {
        if ($user->is($request->user())) {
            return back()->with('error', 'You cannot delete your own account from here.');
        }
        if ($user->is_admin && ! $request->user()->isAdminOwner()) {
            return back()->with('error', self::OWNERS_ONLY);
        }

        $user->delete();

        return back()->with('success', 'User deleted');
    }
}
