<?php

namespace Database\Factories;

use App\Models\Game;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Game>
 */
class GameFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'join_code' => strtoupper(fake()->unique()->bothify('????????')),
            'target_score' => 100,
            'players' => [
                ['name' => 'Ana', 'score' => 0, 'bet' => 1000, 'token_hash' => null],
                ['name' => 'Luis', 'score' => 0, 'bet' => 1000, 'token_hash' => null],
            ],
            'current_player_index' => 0,
            'turn_accumulated' => 0,
            'last_roll' => null,
            'status' => 'playing',
            'winner' => null,
        ];
    }
}
