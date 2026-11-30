<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Ticket orders are paid for (Nov 2026). An order now starts as
 * `pending_payment` with its seats HELD until `expires_at`; a payment
 * confirms it (`paid_at`), and an unpaid hold is released. Payments for a
 * ticket order are rows in the same `payments` table bookings use.
 *
 * Existing rows are already `confirmed` and keep that status; their
 * `paid_at` is backfilled from `created_at`, which is when the old flow
 * confirmed them.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ticket_purchases', function (Blueprint $table) {
            $table->timestamp('expires_at')->nullable()->after('status');
            $table->timestamp('paid_at')->nullable()->after('expires_at');
            $table->index(['status', 'expires_at']);
        });

        DB::table('ticket_purchases')->where('status', 'confirmed')->whereNull('paid_at')
            ->update(['paid_at' => DB::raw('created_at')]);

        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('ticket_purchase_id')->nullable()->after('booking_id')
                ->constrained('ticket_purchases')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('ticket_purchase_id');
        });

        Schema::table('ticket_purchases', function (Blueprint $table) {
            $table->dropIndex(['status', 'expires_at']);
            $table->dropColumn(['expires_at', 'paid_at']);
        });
    }
};
