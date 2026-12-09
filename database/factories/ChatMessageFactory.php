<?php

namespace Database\Factories;

use App\Models\ChatMessage;
use App\Models\Game;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ChatMessage>
 */
class ChatMessageFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'game_id' => Game::factory(),
            'player_index' => 0,
            'player_name' => fake()->firstName(),
            'message' => fake()->sentence(),
        ];
    }
}
