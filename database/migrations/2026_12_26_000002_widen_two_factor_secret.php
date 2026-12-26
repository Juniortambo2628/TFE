<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The encrypted secret is about 250 characters and the column held 191, so on
 * MySQL two-factor could not be set up. SQLite, which the tests run on,
 * ignores a column's length.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_security_settings', function (Blueprint $table) {
            $table->text('two_factor_secret')->nullable()->change();
        });
    }

    public function down(): void
    {
        // Not narrowed again: that would cut the secrets saved since.
    }
};
