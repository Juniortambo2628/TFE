<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Per-stand pricing: a block may carry its own seat price.
 *
 * Null means "the tier's price", which is what every existing block keeps,
 * so nothing anyone pays changes until a partner sets a stand price. The
 * partner sets it per STAND (Partner → Pricing), which writes the same price
 * to every block of that stand in that tier; the column is per block so the
 * purchase flow reads one row, the one it is already selling from.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ticket_blocks', function (Blueprint $table) {
            $table->decimal('price', 10, 2)->nullable()->after('sold');
        });
    }

    public function down(): void
    {
        Schema::table('ticket_blocks', function (Blueprint $table) {
            $table->dropColumn('price');
        });
    }
};
