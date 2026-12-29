<?php

namespace App\AdminTeam;

use App\Mail\AdminInvitation;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Okjt\Kit\Http\Controllers\CollaborationController;
use Okjt\Kit\Workspace\CurrentWorkspace;
use RuntimeException;

/**
 * Who the admins are, and who is here now (the kit's CollaborationController).
 * `users.is_admin` stays the one record of who is an admin; workspace_members
 * only says what each may do (User::roleIn()).
 */
class TeamController extends CollaborationController
{
    /** Where an invitation link lands. */
    public function invitation()
    {
        return Inertia::render('Auth/AcceptInvite');
    }

    public function accept(Request $request): JsonResponse
    {
        // Only someone waiting on an invitation: the token is the password
        // reset's, and that link must not last as long as an invitation.
        $waiting = User::where('email', $request->string('email')->toString())
            ->where('is_admin', true)->whereNotNull('invited_by')->whereNull('invite_accepted_at')->exists();

        return $waiting
            ? CurrentWorkspace::run(AdminWorkspace::current(), fn () => parent::accept($request))
            : $this->errorResponse('This invitation link is invalid or has expired. Ask for a new one.', 422);
    }

    public function remove(Request $request, mixed $user): JsonResponse
    {
        $response = parent::remove($request, $user);

        // Their account stays; it is no longer an admin's.
        if ($response->isSuccessful()) {
            User::whereKey($user)->first()?->update(['is_admin' => false]);
        }

        return $response;
    }

    protected function members(): Builder
    {
        return User::query()->where('is_admin', true);
    }

    protected function ownerCount(): int
    {
        return $this->members()->get()->filter->isAdminOwner()->count();
    }

    protected function signInLink(): string
    {
        return route('login');
    }

    protected function acceptLink(string $email, string $token): string
    {
        return route('admin-invite', ['email' => $email, 'token' => $token]);
    }

    protected function sendInvitation(Model $invitee, Model $inviter, string $link, ?string $message): void
    {
        // Written to the log, it reaches nobody: say so, and the link is
        // shown for the owner to pass on.
        if (config('mail.default') === 'log') {
            throw new RuntimeException('no mail server is set up');
        }

        Mail::to($invitee->email)->send(new AdminInvitation($inviter->name, $link, $message));
    }

    /** They sign in next, the usual way, so there is one sign-in and one login history. */
    protected function acceptedPayload(Model $user): array
    {
        return ['user' => $user->only(['id', 'name', 'email'])];
    }
}
