<?php

namespace Database\Seeders;

use App\Models\ChatMessage;
use App\Models\Game;
use Illuminate\Database\Seeder;

class ChatMessageSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $game = Game::query()->first();

        if ($game !== null) {
            ChatMessage::factory()->count(3)->for($game)->create();
        }
    }
}
