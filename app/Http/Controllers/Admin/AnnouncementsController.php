<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Support\ActivityNotifier;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

class AnnouncementsController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:shown,hidden'],
        ]);

        return Inertia::render('Admin/Announcements', [
            'announcements' => Announcement::latest()->latest('id')
                ->when($filters['search'] ?? null, fn ($q, $s) => $q->whereAny(['title', 'content'], 'like', "%{$s}%"))
                ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('is_active', $status === 'shown'))
                ->paginate(20)
                ->withQueryString(),
            'counts' => [
                'all' => Announcement::count(),
                'shown' => Announcement::where('is_active', true)->count(),
                'hidden' => Announcement::where('is_active', false)->count(),
            ],
            'filters' => $filters,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'type' => 'required|string|in:info,success,warning,danger',
            'is_active' => 'boolean',
        ]);

        $announcement = Announcement::create($validated);

        if ($announcement->is_active ?? true) {
            ActivityNotifier::broadcastToFans([
                'type' => 'announcement',
                'title' => $announcement->title,
                'body' => Str::limit(strip_tags((string) $announcement->content), 100),
                'icon' => 'fas fa-bullhorn',
                'action_url' => route('fan.communication'),
            ]);
        }

        return back()->with('success', 'Announcement posted successfully');
    }

    public function update(Request $request, Announcement $announcement)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'type' => 'required|string|in:info,success,warning,danger',
            'is_active' => 'boolean',
        ]);

        $announcement->update($validated);

        return back()->with('success', 'Announcement updated');
    }

    public function toggle(Announcement $announcement)
    {
        $announcement->update(['is_active' => ! $announcement->is_active]);

        return back()->with('success', 'Announcement status updated');
    }

    public function destroy(Announcement $announcement)
    {
        $announcement->delete();

        return back()->with('success', 'Announcement deleted');
    }
}
