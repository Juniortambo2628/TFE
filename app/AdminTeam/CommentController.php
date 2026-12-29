<?php

namespace App\AdminTeam;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\ActivityNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Okjt\Kit\Support\ApiResponse;

/** Comments between admins on a record. A viewer reads them (EnsureAdminMay). */
class CommentController extends Controller
{
    use ApiResponse;

    /** One record's comments, and who can be told about a new one. */
    public function index(Request $request): JsonResponse
    {
        [$type, $id, $name] = $this->subject($request);

        return $this->successResponse([
            'name' => $name,
            'comments' => Comment::about($type, $id)->whereNull('parent_id')
                ->with(['author:id,name', 'replies.author:id,name'])
                ->oldest()->oldest('id')->get()
                ->map(fn (Comment $comment) => $this->shape($comment, $request->user())),
            'people' => $this->colleagues()->whereKeyNot($request->user()->id)->orderBy('name')->get(['id', 'name'])
                ->map->only(['id', 'name']),
        ]);
    }

    /** How many comments each record of a page has: { id: count }. */
    public function counts(Request $request): JsonResponse
    {
        $validated = $request->validate(['on' => ['required', Rule::in(array_keys(Comment::SUBJECTS))]]);

        return $this->successResponse((object) Comment::where('subject_type', $validated['on'])
            ->selectRaw('subject_id, count(*) as n')->groupBy('subject_id')->pluck('n', 'subject_id')
            ->map(fn ($n) => (int) $n)->all());
    }

    public function store(Request $request): JsonResponse
    {
        [$type, $id, $name] = $this->subject($request);
        $validated = $request->validate([
            'body' => ['required', 'string', 'max:5000'],
            // A reply is to a comment on the same record, and one level deep.
            'parent_id' => ['nullable', 'integer', Rule::exists('admin_comments', 'id')
                ->where('subject_type', $type)->where('subject_id', $id)->whereNull('parent_id')],
            'tell' => ['array', 'max:50'],
            'tell.*' => ['integer'],
        ]);

        $before = Comment::about($type, $id)->whereNotNull('user_id')->pluck('user_id');
        $comment = Comment::create([
            'subject_type' => $type,
            'subject_id' => $id,
            'parent_id' => $validated['parent_id'] ?? null,
            'user_id' => $request->user()->id,
            'body' => $validated['body'],
        ]);
        $this->tell($comment, $name, $before->merge($validated['tell'] ?? []), $request->user());

        return $this->createdResponse($this->shape($comment, $request->user()));
    }

    public function update(Request $request, Comment $comment): JsonResponse
    {
        if ($comment->user_id !== $request->user()->id) {
            return $this->forbiddenResponse('Only the person who wrote it can change it.');
        }
        $comment->update([...$request->validate(['body' => ['required', 'string', 'max:5000']]), 'edited_at' => now()]);

        return $this->successResponse($this->shape($comment, $request->user()));
    }

    public function destroy(Request $request, Comment $comment): JsonResponse
    {
        if (! $this->mayDelete($comment, $request->user())) {
            return $this->forbiddenResponse('Only the person who wrote it, or an owner, can delete it.');
        }
        $comment->delete();

        return $this->deletedResponse();
    }

    /** @return array{0: string, 1: string, 2: string} type, id and name of the record asked about */
    private function subject(Request $request): array
    {
        $validated = $request->validate([
            'on' => ['required', Rule::in(array_keys(Comment::SUBJECTS))],
            'id' => ['required', 'max:64'],
        ]);
        $id = (string) $validated['id'];
        $name = Comment::nameOf($validated['on'], $id);
        abort_if($name === null, 404, 'It is not there any more.');

        return [$validated['on'], $id, $name];
    }

    /** Those picked, and those already in the conversation, in the bell. */
    private function tell(Comment $comment, string $name, Collection $ids, User $from): void
    {
        $url = route(Comment::SUBJECTS[$comment->subject_type]['route'], ['comments' => $comment->subject_id]);

        foreach ($this->colleagues()->whereKey($ids->unique())->get() as $person) {
            ActivityNotifier::notify($person, [
                'type' => 'admin_comment',
                'title' => "{$from->name} commented on “{$name}”",
                'body' => Str::limit($comment->body, 140),
                'icon' => 'fas fa-comment',
                'action_url' => $url,
            ], $from);
        }
    }

    /** The admins, without those who have not taken up their invitation. */
    private function colleagues()
    {
        return User::where('is_admin', true)
            ->where(fn ($q) => $q->whereNull('invited_by')->orWhereNotNull('invite_accepted_at'));
    }

    private function mayDelete(Comment $comment, User $user): bool
    {
        return $comment->user_id === $user->id || $user->isAdminOwner();
    }

    private function shape(Comment $comment, User $reader): array
    {
        return [
            'id' => $comment->id,
            'body' => $comment->body,
            'author' => $comment->author?->only(['id', 'name']),
            'created_at' => $comment->created_at,
            'edited' => $comment->edited_at !== null,
            'may_edit' => $comment->user_id === $reader->id && $reader->canEditAdmin(),
            'may_delete' => $this->mayDelete($comment, $reader) && $reader->canEditAdmin(),
            'replies' => $comment->parent_id ? [] : $comment->replies->map(fn (Comment $reply) => $this->shape($reply, $reader)),
        ];
    }
}
