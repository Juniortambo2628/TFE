<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** What the admins say to each other about a record (App\AdminTeam\Comment). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admin_comments', function (Blueprint $table) {
            $table->id();
            // A page of the admin and what it lists. A tournament's id is a word.
            $table->string('subject_type', 40);
            $table->string('subject_id', 64);
            $table->foreignId('parent_id')->nullable()->constrained('admin_comments')->cascadeOnDelete();
            // A comment outlives the account that wrote it.
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->text('body');
            $table->timestamp('edited_at')->nullable();
            $table->timestamps();
            $table->index(['subject_type', 'subject_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_comments');
    }
};
