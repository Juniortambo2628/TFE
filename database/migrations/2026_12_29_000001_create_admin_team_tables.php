<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Admins working together, on the OKJT kit (config/okjt.php): what each may
 * do, who is online and where, and the version history. The kit's own
 * migrations, with foreign keys, so a deleted account leaves nothing behind.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workspace_members', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('workspace_id');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role', 20);
            $table->timestamps();
            $table->unique(['workspace_id', 'user_id']);
        });

        // When each person last opened each page, for its "new changes" count.
        Schema::create('module_visits', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('workspace_id');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('module', 40);
            $table->timestamp('seen_at')->useCurrent();
            $table->unique(['workspace_id', 'user_id', 'module']);
        });

        Schema::create('revisions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('workspace_id')->nullable()->index();
            $table->string('module', 40)->index();
            $table->string('subject_type');
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->string('subject_label')->nullable();
            $table->string('action', 20); // created | updated | deleted | restored
            $table->longText('before')->nullable();
            $table->longText('after')->nullable();
            $table->json('changed')->nullable();
            // The history outlives the account that made it.
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->uuid('batch')->nullable()->index();
            $table->timestamps();
            $table->index(['subject_type', 'subject_id']);
            $table->index(['module', 'created_at']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('last_active_at')->nullable();
            $table->string('current_module', 40)->nullable();
            $table->string('current_path', 255)->nullable();
            $table->unsignedBigInteger('invited_by')->nullable();
            $table->timestamp('invite_accepted_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['last_active_at', 'current_module', 'current_path', 'invited_by', 'invite_accepted_at']);
        });
        Schema::dropIfExists('revisions');
        Schema::dropIfExists('module_visits');
        Schema::dropIfExists('workspace_members');
    }
};
