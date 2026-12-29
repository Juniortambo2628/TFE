<?php

namespace App\AdminTeam;

use Closure;
use Illuminate\Http\Request;
use Okjt\Kit\Workspace\CurrentWorkspace;
use Symfony\Component\HttpFoundation\Response;

/**
 * On every /admin route, after `is_admin`: what this admin may do. A viewer
 * looks but does not change; `admin_team:owner` is for the owners alone. The
 * request works in the admins' workspace, so what it saves is in the history.
 */
class EnsureAdminMay
{
    /** What a viewer may still send: where they are, and their own account. */
    private const VIEWER_WRITES = ['admin/collaboration/heartbeat', 'admin/profile', 'admin/security/*'];

    public function handle(Request $request, Closure $next, ?string $role = null): Response
    {
        $user = $request->user();

        if ($role === 'owner' && ! $user->isAdminOwner()) {
            return $this->refuse($request, 'Only an owner can do this.');
        }

        if (! $user->canEditAdmin() && ! $request->isMethodSafe() && ! $request->is(...self::VIEWER_WRITES)) {
            return $this->refuse($request, 'You can look around, but not change anything. Ask an owner for access.');
        }

        return CurrentWorkspace::run(AdminWorkspace::current(), fn () => $next($request));
    }

    private function refuse(Request $request, string $message): Response
    {
        return $request->header('X-Inertia') || ! $request->expectsJson()
            ? back()->with('error', $message)
            : response()->json(['success' => false, 'message' => $message, 'reason' => 'role'], 403);
    }
}
