<?php

namespace Tests\Feature\Api;

use App\Events\ChatMessageSent;
use App\Events\GameUpdated;
use App\Models\ChatMessage;
use App\Models\Game;
use App\Support\GameDice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Mockery\MockInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class GameControllerTest extends TestCase
{
    use RefreshDatabase;

    public function test_private_room_channel_requires_a_valid_player_token_and_returns_a_signature(): void
    {
        $game = Game::factory()->create();
        $this->authenticatePlayer($game);
        config([
            'broadcasting.connections.reverb.key' => 'test-key',
            'broadcasting.connections.reverb.secret' => 'test-secret',
            'broadcasting.connections.reverb.app_id' => 'test-app',
            'broadcasting.connections.reverb.options.host' => '127.0.0.1',
            'broadcasting.connections.reverb.options.port' => 8080,
            'broadcasting.connections.reverb.options.scheme' => 'http',
            'broadcasting.connections.reverb.options.useTLS' => false,
        ]);

        $response = $this->postJson("/api/games/{$game->id}/broadcasting/auth", [
            'socket_id' => '123.456',
            'channel_name' => "private-games.{$game->id}",
        ]);

        $response->assertOk()->assertJsonStructure(['auth']);
    }

    public function test_private_room_channel_rejects_requests_without_a_player_token(): void
    {
        $game = Game::factory()->create();

        $this->postJson("/api/games/{$game->id}/broadcasting/auth", [
            'socket_id' => '123.456',
            'channel_name' => "private-games.{$game->id}",
        ])->assertForbidden();
    }

    public function test_private_room_channel_rejects_a_player_token_from_another_game(): void
    {
        $game = Game::factory()->create();
        $otherGame = Game::factory()->create();
        $this->authenticatePlayer($game);

        $this->postJson("/api/games/{$otherGame->id}/broadcasting/auth", [
            'socket_id' => '123.456',
            'channel_name' => "private-games.{$otherGame->id}",
        ])->assertForbidden();
    }

    public function test_private_room_channel_rejects_a_different_channel_name(): void
    {
        $game = Game::factory()->create();
        $this->authenticatePlayer($game);

        $this->postJson("/api/games/{$game->id}/broadcasting/auth", [
            'socket_id' => '123.456',
            'channel_name' => 'private-games.999',
        ])->assertForbidden();
    }

    public function test_game_state_updates_broadcast_without_player_tokens(): void
    {
        Event::fake([GameUpdated::class]);

        $response = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'players' => ['Ana', 'Luis'],
        ])->assertCreated();

        Event::assertDispatched(GameUpdated::class, fn (GameUpdated $event): bool => $event->game['id'] === $response->json('game.id')
                && ! array_key_exists('token_hash', $event->game['players'][0])
        );
    }

    public function test_chat_message_is_saved_with_the_authorized_player_and_broadcast(): void
    {
        $game = Game::factory()->create();
        $this->authenticatePlayer($game);
        Event::fake([ChatMessageSent::class]);

        $response = $this->postJson("/api/games/{$game->id}/messages", [
            'message' => '  ¡Hola a todos!  ',
        ]);

        $response->assertCreated()
            ->assertJsonPath('message.player_name', 'Ana')
            ->assertJsonPath('message.message', '¡Hola a todos!');
        $this->assertDatabaseHas('chat_messages', [
            'game_id' => $game->id,
            'player_index' => 0,
            'player_name' => 'Ana',
            'message' => '¡Hola a todos!',
        ]);
        Event::assertDispatched(ChatMessageSent::class, fn (ChatMessageSent $event): bool => $event->gameId === $game->id && $event->message['message'] === '¡Hola a todos!'
        );
    }

    public function test_chat_history_is_only_available_to_a_player_in_that_game(): void
    {
        $game = Game::factory()->create();
        $otherGame = Game::factory()->create();
        $this->authenticatePlayer($game);

        $this->getJson("/api/games/{$otherGame->id}/messages")->assertForbidden();
    }

    public function test_chat_history_returns_the_latest_fifty_messages_in_order(): void
    {
        $game = Game::factory()->create();
        $messages = ChatMessage::factory()->count(52)->for($game)->create();
        $this->authenticatePlayer($game);

        $this->getJson("/api/games/{$game->id}/messages")
            ->assertOk()
            ->assertJsonCount(50, 'messages')
            ->assertJsonPath('messages.0.id', $messages[2]->id)
            ->assertJsonPath('messages.49.id', $messages[51]->id);
    }

    public function test_chat_rejects_blank_messages_without_saving_them(): void
    {
        $game = Game::factory()->create();
        $this->authenticatePlayer($game);

        $this->postJson("/api/games/{$game->id}/messages", [
            'message' => '   ',
        ])->assertUnprocessable();

        $this->assertDatabaseCount('chat_messages', 0);
    }

    public function test_open_room_lets_players_choose_their_own_names(): void
    {
        $created = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'creator_name' => 'Henry',
            'max_players' => 3,
        ]);

        $created->assertCreated()
            ->assertJsonPath('game.status', 'waiting')
            ->assertJsonPath('game.players.0.name', 'Henry')
            ->assertJsonPath('game.players.1.name', null)
            ->assertJsonPath('game.players.2.name', null)
            ->assertJsonCount(3, 'game.players');

        $joined = $this->postJson('/api/games/join', [
            'join_code' => $created->json('game.join_code'),
            'name' => 'María',
        ]);

        $joined->assertOk()
            ->assertJsonPath('game.status', 'waiting')
            ->assertJsonPath('game.players.1.name', 'María')
            ->assertJsonPath('game.players.1.joined', true);

        $this->postJson('/api/games/join', [
            'join_code' => $created->json('game.join_code'),
            'name' => 'Carlos',
        ])->assertOk()
            ->assertJsonPath('game.status', 'playing')
            ->assertJsonPath('game.players.2.name', 'Carlos');
    }

    public function test_room_creator_can_add_a_player_slot_before_starting(): void
    {
        $created = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'creator_name' => 'Henry',
            'max_players' => 2,
        ])->assertCreated();

        $this->withHeaders([
            'Authorization' => 'Bearer '.$created->json('player_token'),
            'X-Player-Index' => '0',
        ])->postJson("/api/games/{$created->json('game.id')}/players")
            ->assertOk()
            ->assertJsonPath('game.status', 'waiting')
            ->assertJsonCount(3, 'game.players')
            ->assertJsonPath('game.players.2.joined', false);
    }

    public function test_creator_can_start_with_only_the_players_who_joined(): void
    {
        $created = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'creator_name' => 'Henry',
            'max_players' => 3,
        ])->assertCreated();
        $this->postJson('/api/games/join', [
            'join_code' => $created->json('game.join_code'),
            'name' => 'María',
        ])->assertOk();

        $this->withHeaders([
            'Authorization' => 'Bearer '.$created->json('player_token'),
            'X-Player-Index' => '0',
        ])->postJson("/api/games/{$created->json('game.id')}/start")
            ->assertOk()
            ->assertJsonPath('game.status', 'playing')
            ->assertJsonCount(2, 'game.players');

        $game = Game::findOrFail($created->json('game.id'));
        $this->assertSame(2, count($game->players));
        $this->assertSame(0, $game->current_player_index);
        $this->assertNotNull($game->turn_started_at);
    }

    public function test_room_cannot_start_until_two_players_have_joined(): void
    {
        $created = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'creator_name' => 'Henry',
            'max_players' => 3,
        ])->assertCreated();

        $this->withHeaders([
            'Authorization' => 'Bearer '.$created->json('player_token'),
            'X-Player-Index' => '0',
        ])->postJson("/api/games/{$created->json('game.id')}/start")
            ->assertUnprocessable();

        $this->assertSame('waiting', Game::findOrFail($created->json('game.id'))->status);
    }

    public function test_non_creator_cannot_add_a_player_slot_or_start_the_room(): void
    {
        $created = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'creator_name' => 'Henry',
            'max_players' => 3,
        ])->assertCreated();
        $joined = $this->postJson('/api/games/join', [
            'join_code' => $created->json('game.join_code'),
            'name' => 'María',
        ])->assertOk();

        $this->withHeaders([
            'Authorization' => 'Bearer '.$joined->json('player_token'),
            'X-Player-Index' => '1',
        ])->postJson("/api/games/{$created->json('game.id')}/players")->assertForbidden();

        $this->withHeaders([
            'Authorization' => 'Bearer '.$joined->json('player_token'),
            'X-Player-Index' => '1',
        ])->postJson("/api/games/{$created->json('game.id')}/start")->assertForbidden();

        $this->assertSame(3, count(Game::findOrFail($created->json('game.id'))->players));
        $this->assertSame('waiting', Game::findOrFail($created->json('game.id'))->status);
    }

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
                    'status' => 'waiting',
                    'players' => [
                        ['name' => 'Ana', 'score' => 0, 'bet' => 5000, 'joined' => true],
                        ['name' => 'Luis', 'score' => 0, 'bet' => 5000, 'joined' => false],
                    ],
                ],
            ]);

        $game = Game::query()->firstOrFail();
        $this->assertSame(5000, $game->players[0]['bet']);
        $this->assertSame(5000, $game->players[1]['bet']);
        $this->assertArrayNotHasKey('token_hash', $response->json('game.players.0'));
        $this->assertIsString($response->json('player_token'));
        $this->assertSame(8, strlen($game->join_code));
    }

    public function test_joining_the_reserved_player_starts_the_room_and_returns_a_private_token(): void
    {
        $created = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'players' => ['Ana', 'Luis'],
        ])->assertCreated();

        $gameId = $created->json('game.id');
        $joinCode = $created->json('game.join_code');
        $response = $this->postJson('/api/games/join', [
            'join_code' => strtolower($joinCode),
            'name' => ' luis ',
        ]);

        $response->assertOk()
            ->assertJsonPath('game.status', 'playing')
            ->assertJsonPath('game.players.1.joined', true)
            ->assertJsonPath('player_index', 1);
        $this->assertNotNull(Game::findOrFail($gameId)->turn_started_at);
        $this->assertArrayNotHasKey('token_hash', $response->json('game.players.1'));
        $this->assertIsString($response->json('player_token'));
        $this->assertSame('playing', Game::findOrFail($gameId)->status);

        $this->withHeaders([
            'Authorization' => 'Bearer '.$response->json('player_token'),
            'X-Player-Index' => '1',
        ])->getJson("/api/games/{$gameId}")->assertOk()
            ->assertJsonPath('game.id', $gameId);
    }

    public function test_join_rejects_a_name_not_reserved_in_the_room(): void
    {
        $created = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'players' => ['Ana', 'Luis'],
        ])->assertCreated();

        $this->postJson('/api/games/join', [
            'join_code' => $created->json('game.join_code'),
            'name' => 'Eva',
        ])->assertUnprocessable()
            ->assertJsonPath('message', 'Ese nombre no está disponible en esta sala.');

        $this->assertSame('waiting', Game::findOrFail($created->json('game.id'))->status);
    }

    public function test_game_state_is_forbidden_without_a_player_token(): void
    {
        $created = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'players' => ['Ana', 'Luis'],
        ])->assertCreated();

        $this->getJson("/api/games/{$created->json('game.id')}")->assertForbidden();
    }

    public function test_player_token_cannot_read_another_game(): void
    {
        $firstGame = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'players' => ['Ana', 'Luis'],
        ])->assertCreated();
        $otherGame = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'players' => ['Eva', 'Juan'],
        ])->assertCreated();

        $this->withHeaders([
            'Authorization' => 'Bearer '.$firstGame->json('player_token'),
            'X-Player-Index' => '0',
        ])->getJson("/api/games/{$otherGame->json('game.id')}")->assertForbidden();
    }

    public function test_roll_is_rejected_until_every_player_has_joined(): void
    {
        $created = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'players' => ['Ana', 'Luis'],
        ])->assertCreated();

        $this->withHeaders([
            'Authorization' => 'Bearer '.$created->json('player_token'),
            'X-Player-Index' => '0',
        ])->postJson("/api/games/{$created->json('game.id')}/roll")->assertStatus(409);

        $this->assertSame('waiting', Game::findOrFail($created->json('game.id'))->status);
    }

    public function test_only_the_current_player_can_roll_the_dice(): void
    {
        $created = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'players' => ['Ana', 'Luis'],
        ])->assertCreated();
        $joined = $this->postJson('/api/games/join', [
            'join_code' => $created->json('game.join_code'),
            'name' => 'Luis',
        ])->assertOk();

        $this->withHeaders([
            'Authorization' => 'Bearer '.$joined->json('player_token'),
            'X-Player-Index' => '1',
        ])->postJson("/api/games/{$created->json('game.id')}/roll")->assertForbidden();

        $this->assertNull(Game::findOrFail($created->json('game.id'))->last_roll);
    }

    public function test_only_the_current_player_can_hold_turn_points(): void
    {
        $created = $this->postJson('/api/games', [
            'target_score' => 100,
            'bet_per_player' => 5000,
            'players' => ['Ana', 'Luis'],
        ])->assertCreated();
        $joined = $this->postJson('/api/games/join', [
            'join_code' => $created->json('game.join_code'),
            'name' => 'Luis',
        ])->assertOk();
        $game = Game::findOrFail($created->json('game.id'));
        $game->turn_accumulated = 6;
        $game->save();

        $this->withHeaders([
            'Authorization' => 'Bearer '.$joined->json('player_token'),
            'X-Player-Index' => '1',
        ])->postJson("/api/games/{$game->id}/hold")->assertForbidden();

        $this->assertSame(6, $game->fresh()->turn_accumulated);
        $this->assertSame(0, $game->fresh()->players[1]['score']);
    }

    public function test_show_advances_the_turn_after_twenty_seconds_without_a_roll(): void
    {
        $this->travelTo(now()->startOfSecond());
        $game = Game::factory()->create([
            'turn_accumulated' => 6,
            'turn_started_at' => now()->subSeconds(20),
        ]);
        $this->authenticatePlayer($game);
        Event::fake([GameUpdated::class]);

        $this->getJson("/api/games/{$game->id}")
            ->assertOk()
            ->assertJsonPath('game.current_player_index', 1)
            ->assertJsonPath('game.turn_accumulated', 0)
            ->assertJsonPath('turn_expired', true);

        $this->assertSame(1, $game->fresh()->current_player_index);
        $this->assertSame(0, $game->fresh()->turn_accumulated);
        $this->assertSame(now()->toDateTimeString(), $game->fresh()->turn_started_at->toDateTimeString());
        Event::assertDispatched(GameUpdated::class);
    }

    public function test_turn_does_not_expire_before_twenty_seconds(): void
    {
        $this->travelTo(now()->startOfSecond());
        $game = Game::factory()->create([
            'turn_accumulated' => 6,
            'turn_started_at' => now()->subSeconds(19),
        ]);
        $this->authenticatePlayer($game);

        $this->getJson("/api/games/{$game->id}")
            ->assertOk()
            ->assertJsonPath('game.current_player_index', 0)
            ->assertJsonPath('game.turn_accumulated', 6);
    }

    public function test_late_roll_advances_the_turn_without_rolling_the_dice(): void
    {
        $this->travelTo(now()->startOfSecond());
        $game = Game::factory()->create([
            'turn_started_at' => now()->subSeconds(21),
        ]);
        $this->authenticatePlayer($game);
        $this->mock(GameDice::class, function (MockInterface $mock): void {
            $mock->shouldNotReceive('roll');
        });

        $this->postJson("/api/games/{$game->id}/roll")
            ->assertOk()
            ->assertJsonPath('turn_expired', true)
            ->assertJsonPath('game.current_player_index', 1)
            ->assertJsonPath('game.last_roll', null);

        $this->assertNull($game->fresh()->last_roll);
        $this->assertSame(1, $game->fresh()->current_player_index);
    }

    public function test_a_successful_roll_does_not_restart_the_turn_timer(): void
    {
        $this->travelTo(now()->startOfSecond());
        $turnStartedAt = now()->subSeconds(5);
        $game = Game::factory()->create(['turn_started_at' => $turnStartedAt]);
        $this->authenticatePlayer($game);
        $this->mock(GameDice::class, function (MockInterface $mock): void {
            $mock->shouldReceive('roll')->once()->andReturn(3);
        });

        $this->postJson("/api/games/{$game->id}/roll")->assertOk();

        $this->assertSame($turnStartedAt->toDateTimeString(), $game->fresh()->turn_started_at->toDateTimeString());
    }

    public function test_holding_points_starts_a_fresh_timer_for_the_next_player(): void
    {
        $this->travelTo(now()->startOfSecond());
        $game = Game::factory()->create([
            'turn_accumulated' => 6,
            'turn_started_at' => now()->subSeconds(10),
        ]);
        $this->authenticatePlayer($game);

        $this->postJson("/api/games/{$game->id}/hold")
            ->assertOk()
            ->assertJsonPath('game.current_player_index', 1);

        $updatedGame = $game->fresh();
        $this->assertSame(now()->toDateTimeString(), $updatedGame->turn_started_at->toDateTimeString());
        $this->assertSame(6, $updatedGame->players[0]['score']);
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
        $this->authenticatePlayer($game);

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
        $this->authenticatePlayer($game);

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
        $this->authenticatePlayer($game);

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
        $this->authenticatePlayer($game);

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

    private function authenticatePlayer(Game $game, int $playerIndex = 0): void
    {
        $playerToken = 'test-player-token-'.$playerIndex;
        $players = $game->players;
        $players[$playerIndex]['token_hash'] = hash('sha256', $playerToken);
        $game->players = $players;
        $game->save();

        $this->withHeaders([
            'Authorization' => 'Bearer '.$playerToken,
            'X-Player-Index' => (string) $playerIndex,
        ]);
    }
}
