<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Models\Message;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;

class MessagesController extends Controller
{
    /**
     * One box at a time. The inbox is two tables (the contact form, and
     * messages between accounts), so it is paged over their union.
     */
    public function index(Request $request)
    {
        $filters = $request->validate([
            'box' => ['nullable', 'in:inbox,sent,notifications'],
            'search' => ['nullable', 'string', 'max:255'],
        ]);
        $box = $filters['box'] ?? 'inbox';
        $user = $request->user();

        return Inertia::render('Admin/Messages', [
            'messages' => match ($box) {
                'notifications' => $user->notifications()->orderBy('id')->paginate(20)->through(fn ($n) => [
                    'id' => $n->id,
                    'source' => 'notification',
                    'person' => 'TFE',
                    'subject' => $n->data['title'] ?? 'Notification',
                    'body' => $n->data['body'] ?? $n->data['message'] ?? '',
                    'created_at' => $n->created_at,
                    'is_read' => (bool) $n->read_at,
                ])->withQueryString(),
                'sent' => $user->sentMessages()->with('recipient')->latest()->latest('id')
                    ->when($filters['search'] ?? null, fn ($q, $s) => $q->whereAny(['subject', 'body'], 'like', "%{$s}%"))
                    ->paginate(20)->withQueryString()
                    ->through(fn (Message $m) => ['person' => 'To '.($m->recipient?->name ?? 'a deleted account'), 'is_read' => true] + $this->internal($m)),
                default => $this->inbox($user, $filters['search'] ?? null),
            },
            'box' => $box,
            'filters' => $filters,
            'stats' => [
                'inbox' => ContactMessage::count() + $user->receivedMessages()->count(),
                'unread' => ContactMessage::where('is_read', false)->count() + $user->receivedMessages()->where('is_read', false)->count(),
                'notifications' => $user->notifications()->count(),
                'sent' => $user->sentMessages()->count(),
            ],
        ]);
    }

    private function inbox(User $user, ?string $search)
    {
        $contact = ContactMessage::query()->toBase()
            ->select('id', 'created_at')->selectRaw("'external' as source")
            ->when($search, fn ($q, $s) => $q->whereAny(['name', 'subject', 'message'], 'like', "%{$s}%"));
        $internal = Message::query()->toBase()
            ->select('id', 'created_at')->selectRaw("'internal' as source")
            ->where('user_id', $user->id)
            ->when($search, fn ($q, $s) => $q->whereAny(['subject', 'body'], 'like', "%{$s}%"));

        // Messages from the same second need a fixed order too, or the database
        // may show one on two pages and another on none. Same for every list here.
        $page = $contact->unionAll($internal)
            ->orderByDesc('created_at')->orderBy('source')->orderByDesc('id')
            ->paginate(20)->withQueryString();
        $ids = $page->getCollection()->groupBy('source')->map->pluck('id');
        $contacts = ContactMessage::findMany($ids['external'] ?? [])->keyBy('id');
        $messages = Message::with('sender')->findMany($ids['internal'] ?? [])->keyBy('id');

        return $page->through(fn ($row) => $row->source === 'internal'
            ? $this->internal($messages[$row->id])
            : [
                'id' => $row->id,
                'source' => 'external',
                'person' => $contacts[$row->id]->name ?: 'A visitor',
                'email' => $contacts[$row->id]->email,
                'subject' => $contacts[$row->id]->subject ?: 'Contact form',
                'body' => $contacts[$row->id]->message,
                'created_at' => $contacts[$row->id]->created_at,
                'is_read' => (bool) $contacts[$row->id]->is_read,
            ]);
    }

    private function internal(Message $message): array
    {
        return [
            'id' => $message->id,
            'source' => 'internal',
            'person' => $message->sender?->name ?? 'TFE',
            'subject' => $message->subject ?: 'Message',
            'body' => $message->body,
            'created_at' => $message->created_at,
            'is_read' => (bool) $message->is_read,
        ];
    }

    public function markAsRead(ContactMessage $message)
    {
        $message->update(['is_read' => true]);

        return back()->with('success', 'Message marked as read');
    }

    public function destroy(ContactMessage $message)
    {
        $message->delete();

        return back()->with('success', 'Message deleted');
    }

    public function markInternalAsRead(Message $internalMessage)
    {
        $internalMessage->update(['is_read' => true]);

        return back()->with('success', 'Internal message marked as read');
    }

    public function destroyInternal(Message $internalMessage)
    {
        $internalMessage->delete();

        return back()->with('success', 'Internal message deleted');
    }
}
