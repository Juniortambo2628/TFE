<?php

namespace App\Http\Controllers\Fan;

use App\Http\Controllers\Controller;
use App\Models\LoanApplication;
use App\Models\SavingsGoal;
use App\Support\FanPayments;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

/**
 * A fan's money at a glance: what they are saving for, what they have paid
 * through TFE, and the financing a partner approved. TFE holds none of it.
 */
class WalletController extends Controller
{
    public function index()
    {
        $userId = Auth::id();
        $goals = SavingsGoal::where('user_id', $userId)->get();
        // Never one sum across currencies.
        $byCurrency = fn (string $column) => $goals
            ->groupBy(fn ($g) => $g->currency ?: 'USD')
            ->map(fn ($group) => (float) $group->sum($column))
            ->filter(fn ($sum) => $sum > 0);

        return Inertia::render('Fan/Wallet', [
            'saved' => (object) $byCurrency('current_amount')->all(),
            'target' => (object) $byCurrency('target_amount')->all(),
            'goals' => $goals->map(fn ($g) => [
                'id' => $g->id,
                'name' => $g->name,
                'current_amount' => (float) $g->current_amount,
                'target_amount' => (float) $g->target_amount,
                'currency' => $g->currency ?: 'USD',
            ])->values(),
            // Loans are USD platform-wide.
            'financing' => (float) LoanApplication::where('user_id', $userId)
                ->whereIn('status', ['APPROVED', 'DISBURSED'])->sum('amount'),
            'payments' => FanPayments::recent($userId, 50),
        ]);
    }
}
