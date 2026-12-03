<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('games', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('target_score');
            $table->json('players');
            $table->unsignedInteger('current_player_index')->default(0);
            $table->unsignedInteger('turn_accumulated')->default(0);
            $table->unsignedTinyInteger('last_roll')->nullable();
            $table->string('status')->default('playing');
            $table->string('winner')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('games');
    }
};
