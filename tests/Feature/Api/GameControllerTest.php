<?php

namespace Tests\Feature\Api;

use App\Models\Game;
use App\Support\GameDice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery\MockInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class GameControllerTest extends TestCase
{
    use RefreshDatabase;

    public function test_store_assigns_the_fixed_bet_to_every_player(): void
    {
        $response = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'players' => ['Ana', 'Luis'],
        ]);

        $response->assertStatus(201)
            ->assertJson([
                'game' => [
                    'players' => [
                        ['name' => 'Ana', 'score' => 0, 'bet' => 5000],
                        ['name' => 'Luis', 'score' => 0, 'bet' => 5000],
                    ],
                ],
            ]);

        $game = Game::query()->firstOrFail();
        $this->assertSame(5000, $game->players[0]['bet']);
        $this->assertSame(5000, $game->players[1]['bet']);
    }

    public function test_store_rejects_a_zero_bet_and_does_not_create_a_game(): void
    {
        $response = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 0,
            'players' => ['Ana', 'Luis'],
        ]);

        $response->assertInvalid([
            'bet_per_player' => 'The bet per player field must be at least 1.',
        ]);
        $this->assertDatabaseCount('games', 0);
    }

    public function test_roll_over_points_needed_discards_turn_and_keeps_permanent_score(): void
    {
        $game = Game::create([
            'target_score' => 100,
            'players' => [
                ['name' => 'Ana', 'score' => 97],
                ['name' => 'Luis', 'score' => 40],
            ],
            'current_player_index' => 0,
            'turn_accumulated' => 2,
            'status' => 'playing',
        ]);

        $this->mock(GameDice::class, function (MockInterface $mock): void {
            $mock->shouldReceive('roll')->once()->andReturn(2);
        });

        $response = $this->postJson("/api/games/{$game->id}/roll");

        $response->assertOk()
            ->assertJson([
                'game' => [
                    'players' => [
                        ['name' => 'Ana', 'score' => 97],
                        ['name' => 'Luis', 'score' => 40],
                    ],
                    'current_player_index' => 1,
                    'turn_accumulated' => 0,
                    'last_roll' => 2,
                    'status' => 'playing',
                ],
            ]);

        $updatedGame = $game->fresh();
        $this->assertSame(97, $updatedGame->players[0]['score']);
        $this->assertSame(1, $updatedGame->current_player_index);
        $this->assertSame(0, $updatedGame->turn_accumulated);
    }

    #[DataProvider('winningRolls')]
    public function test_roll_matching_points_needed_wins_immediately(int $roll): void
    {
        $game = Game::create([
            'target_score' => 100,
            'players' => [
                ['name' => 'Ana', 'score' => 99 - $roll],
                ['name' => 'Luis', 'score' => 40],
            ],
            'current_player_index' => 0,
            'turn_accumulated' => 1,
            'status' => 'playing',
        ]);

        $this->mock(GameDice::class, function (MockInterface $mock) use ($roll): void {
            $mock->shouldReceive('roll')->once()->andReturn($roll);
        });

        $response = $this->postJson("/api/games/{$game->id}/roll");

        $response->assertOk()
            ->assertJson([
                'game' => [
                    'players' => [
                        ['name' => 'Ana', 'score' => 100],
                        ['name' => 'Luis', 'score' => 40],
                    ],
                    'current_player_index' => 0,
                    'turn_accumulated' => 0,
                    'last_roll' => $roll,
                    'status' => 'finished',
                    'winner' => 'Ana',
                ],
            ]);

        $updatedGame = $game->fresh();
        $this->assertSame(100, $updatedGame->players[0]['score']);
        $this->assertSame('finished', $updatedGame->status);
    }

    public static function winningRolls(): array
    {
        return [
            'two points needed' => [2],
            'three points needed' => [3],
            'four points needed' => [4],
            'five points needed' => [5],
            'six points needed' => [6],
        ];
    }

    public function test_roll_of_one_wins_immediately_when_one_point_is_needed(): void
    {
        $game = Game::create([
            'target_score' => 100,
            'players' => [
                ['name' => 'Ana', 'score' => 97],
                ['name' => 'Luis', 'score' => 40],
            ],
            'current_player_index' => 0,
            'turn_accumulated' => 2,
            'status' => 'playing',
        ]);

        $this->mock(GameDice::class, function (MockInterface $mock): void {
            $mock->shouldReceive('roll')->once()->andReturn(1);
        });

        $response = $this->postJson("/api/games/{$game->id}/roll");

        $response->assertOk()
            ->assertJson([
                'game' => [
                    'players' => [
                        ['name' => 'Ana', 'score' => 100],
                        ['name' => 'Luis', 'score' => 40],
                    ],
                    'current_player_index' => 0,
                    'turn_accumulated' => 0,
                    'last_roll' => 1,
                    'status' => 'finished',
                    'winner' => 'Ana',
                ],
            ]);

        $updatedGame = $game->fresh();
        $this->assertSame(100, $updatedGame->players[0]['score']);
        $this->assertSame('finished', $updatedGame->status);
        $this->assertSame('Ana', $updatedGame->winner);
    }

    public function test_roll_of_one_still_loses_turn_when_more_than_one_point_is_needed(): void
    {
        $game = Game::create([
            'target_score' => 100,
            'players' => [
                ['name' => 'Ana', 'score' => 97],
                ['name' => 'Luis', 'score' => 40],
            ],
            'current_player_index' => 0,
            'turn_accumulated' => 0,
            'status' => 'playing',
        ]);

        $this->mock(GameDice::class, function (MockInterface $mock): void {
            $mock->shouldReceive('roll')->once()->andReturn(1);
        });

        $response = $this->postJson("/api/games/{$game->id}/roll");

        $response->assertOk()
            ->assertJson([
                'game' => [
                    'players' => [
                        ['name' => 'Ana', 'score' => 97],
                        ['name' => 'Luis', 'score' => 40],
                    ],
                    'current_player_index' => 1,
                    'turn_accumulated' => 0,
                    'last_roll' => 1,
                    'status' => 'playing',
                ],
            ]);

        $updatedGame = $game->fresh();
        $this->assertSame(97, $updatedGame->players[0]['score']);
        $this->assertSame(1, $updatedGame->current_player_index);
    }
}
