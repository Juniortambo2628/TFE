<?php

namespace App\Http\Controllers;

use App\Models\Budget;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The document a partner attached to a quote (Dec 2026).
 *
 * It can carry a fan's name, dates and prices, so it lives on the private
 * disk and only the fan who owns the plan, the partner quoting it and an
 * admin may have it. It used to be an ordinary public file.
 */
class QuoteDocumentController extends Controller
{
    public const FOLDER = 'documents/partner';

    public function __invoke(Request $request, Budget $budget): StreamedResponse
    {
        $user = $request->user();
        $allowed = $budget->user_id === $user->id
            || $user->is_admin
            || ($user->is_partner && Budget::inPartnerQueue($user->id)->whereKey($budget->id)->exists());

        // 404 either way: do not confirm that the plan or a document exists.
        abort_unless($allowed && $budget->partner_document && Storage::disk('local')->exists($budget->partner_document), 404);

        return Storage::disk('local')->download(
            $budget->partner_document,
            $budget->reference_id.'-quote.'.pathinfo($budget->partner_document, PATHINFO_EXTENSION),
            ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff'],
        );
    }
}
