<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Story;
use Illuminate\Http\Request;
use Inertia\Inertia;

class StoryController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:live,ended'],
        ]);

        $stories = Story::with('user')
            ->withCount(['views', 'replies'])
            ->when($filters['search'] ?? null, fn ($q, $s) => $q->where(fn ($w) => $w
                ->where('caption', 'like', "%{$s}%")
                ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$s}%"))))
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('expires_at', $status === 'live' ? '>' : '<=', now()))
            ->orderByDesc('created_at')->orderByDesc('id')
            ->paginate(20)
            ->withQueryString()
            ->through(fn ($story) => [
                'id' => $story->id,
                'user_name' => $story->user->name ?? 'Unknown',
                'media_type' => $story->media_type,
                // Stored as an absolute URL by Fan\StoriesController::store — pass through as-is.
                'media_url' => $story->media_url,
                'caption' => $story->caption,
                'views_count' => $story->views_count,
                'replies_count' => $story->replies_count,
                'expires_at' => $story->expires_at->format('M j, Y, g:i A'),
                'is_expired' => $story->isExpired(),
                'created_at' => $story->created_at->format('M j, Y'),
            ]);

        return Inertia::render('Admin/Stories', [
            'stories' => $stories,
            'counts' => [
                'all' => Story::count(),
                'live' => Story::where('expires_at', '>', now())->count(),
                'ended' => Story::where('expires_at', '<=', now())->count(),
            ],
            'filters' => $filters,
        ]);
    }

    public function destroy(Story $story)
    {
        $story->delete();

        return back()->with('success', 'Story deleted successfully');
    }
}
