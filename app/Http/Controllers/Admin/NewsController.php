<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\News;
use App\Services\MediaLibraryService;
use App\Traits\Uploadable;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Inertia\Inertia;

class NewsController extends Controller
{
    use Uploadable;

    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:255'],
        ]);

        $category = fn ($q, $name) => $name === 'General'
            ? $q->where(fn ($w) => $w->whereNull('category')->orWhereIn('category', ['', 'General']))
            : $q->where('category', $name);

        return Inertia::render('Admin/News', [
            'news' => News::latest()->latest('id')
                ->when($filters['search'] ?? null, fn ($q, $s) => $q->whereAny(['title', 'content'], 'like', "%{$s}%"))
                ->when($filters['category'] ?? null, $category)
                ->paginate(20)
                ->withQueryString(),
            'categories' => News::pluck('category')
                ->countBy(fn ($name) => $name ?: 'General')
                ->sortKeys()
                ->map(fn ($count, $name) => ['name' => $name, 'count' => $count])
                ->values(),
            'filters' => $filters,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'image' => MediaLibraryService::imageRules(required: false),
            'category' => 'nullable|string',
        ]);

        if ($request->hasFile('image')) {
            $validated['image'] = $this->uploadFile($request->file('image'), 'news');
        }

        News::create($validated);

        return back()->with('success', 'News article created');
    }

    public function update(Request $request, News $news)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'image' => MediaLibraryService::imageRules(required: false),
            'category' => 'nullable|string',
        ]);

        if ($request->hasFile('image')) {
            $validated['image'] = $this->uploadFile($request->file('image'), 'news');
        }

        // No new picture: keep the one it has.
        $news->update($request->hasFile('image') ? $validated : Arr::except($validated, 'image'));

        return back()->with('success', 'News article updated');
    }

    public function destroy(News $news)
    {
        // Its picture stays in the media library: the history can bring this back.
        $news->delete();

        return back()->with('success', 'News article deleted');
    }
}
