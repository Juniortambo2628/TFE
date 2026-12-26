<?php

namespace App\Http\Controllers;

use App\Models\AnalyticsEvent;
use Illuminate\Http\Request;

class AnalyticsController extends Controller
{
    public function track(Request $request)
    {
        $request->validate([
            'event' => 'required|string|max:64',
            'data' => ['nullable', 'array', function (string $key, $value, $fail) {
                if (strlen((string) json_encode($value)) > 2048) {
                    $fail('Too much data.');
                }
            }],
        ]);

        AnalyticsEvent::log($request->event, $request->data);

        return response()->json(['status' => 'success']);
    }
}
