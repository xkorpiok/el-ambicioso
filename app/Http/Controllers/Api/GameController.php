<?php

namespace App\Http\Controllers\Api;

use App\Events\ChatMessageSent;
use App\Events\GameUpdated;
use App\Http\Controllers\Controller;
use App\Models\ChatMessage;
use App\Models\Game;
use App\Support\GameDice;
use Illuminate\Broadcasting\Broadcasters\PusherBroadcaster;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class GameController extends Controller
{
    private const TURN_DURATION_SECONDS = 20;

    public function store(Request $request): JsonResponse
    {
        $input = $request->all();

        if (isset($input['players']) && is_array($input['players'])) {
            $input['players'] = array_map(
                static fn ($name) => is_string($name) ? trim($name) : $name,
                $input['players']
            );
        }

        $validated = validator($input, [
            'target_score' => ['required', 'integer', 'min:10', 'max:1000'],
            'bet_per_player' => ['required', 'integer', 'min:1', 'max:1000000000'],
            'creator_name' => ['sometimes', 'required', 'string', 'min:1', 'max:80'],
            'max_players' => ['sometimes', 'required', 'integer', 'min:2', 'max:10'],
            'players' => ['required_without:creator_name', 'array', 'min:2', 'max:10'],
            'players.*' => ['required_with:players', 'string', 'min:1', 'max:80', 'distinct:ignore_case'],
        ])->validate();

        if (isset($validated['creator_name'])) {
            $maxPlayers = $validated['max_players'];
            $players = array_fill(0, $maxPlayers, [
                'name' => null,
                'score' => 0,
                'bet' => $validated['bet_per_player'],
                'token_hash' => null,
            ]);
            $players[0]['name'] = trim($validated['creator_name']);
        } else {
            $players = array_map(
                static fn (string $name): array => [
                    'name' => $name,
                    'score' => 0,
                    'bet' => $validated['bet_per_player'],
                    'token_hash' => null,
                ],
                $validated['players']
            );
        }

        $playerToken = Str::random(64);
        $players[0]['token_hash'] = hash('sha256', $playerToken);

        $game = Game::create([
            'join_code' => $this->generateJoinCode(),
            'target_score' => $validated['target_score'],
            'players' => $players,
            'current_player_index' => 0,
            'turn_accumulated' => 0,
            'status' => 'waiting',
        ]);

        $this->broadcastGameUpdate($game);

        return $this->gameResponse($game, $playerToken, 0, 201);
    }

    public function join(Request $request): JsonResponse
    {
        $input = $request->all();

        if (isset($input['join_code']) && is_string($input['join_code'])) {
            $input['join_code'] = Str::upper(trim($input['join_code']));
        }

        if (isset($input['name']) && is_string($input['name'])) {
            $input['name'] = trim($input['name']);
        }

        $validated = validator($input, [
            'join_code' => ['required', 'string', 'size:8', 'alpha_num'],
            'name' => ['required', 'string', 'min:1', 'max:80'],
        ])->validate();

        [$game, $playerToken, $playerIndex] = DB::transaction(function () use ($validated): array {
            $game = Game::query()
                ->where('join_code', $validated['join_code'])
                ->lockForUpdate()
                ->firstOrFail();
            abort_if($game->status !== 'waiting', 409, 'La partida ya inició o terminó.');

            $players = $game->players;
            $playerIndex = null;

            foreach ($players as $index => $player) {
                if (! empty($player['name']) && strcasecmp($player['name'], $validated['name']) === 0) {
                    abort_unless(! isset($player['token_hash']), 409, 'Ese jugador ya se unió a la partida.');
                    $playerIndex = $index;
                    break;
                }
            }

            if ($playerIndex === null) {
                foreach ($players as $index => $player) {
                    if (empty($player['name']) && ! isset($player['token_hash'])) {
                        $playerIndex = $index;
                        break;
                    }
                }

                if ($playerIndex === null) {
                    abort(422, 'Ese nombre no está disponible en esta sala.');
                }
            }

            $playerToken = Str::random(64);
            $players[$playerIndex]['name'] = trim($validated['name']);
            $players[$playerIndex]['token_hash'] = hash('sha256', $playerToken);
            $game->players = $players;

            foreach ($players as $player) {
                if (! isset($player['token_hash'])) {
                    $game->save();

                    return [$game, $playerToken, $playerIndex];
                }
            }

            $game->status = 'playing';
            $game->turn_started_at = now();
            $game->save();

            return [$game, $playerToken, $playerIndex];
        });

        $this->broadcastGameUpdate($game);

        return $this->gameResponse($game, $playerToken, $playerIndex);
    }

    public function addPlayerSlot(Game $game, Request $request): JsonResponse
    {
        $game = DB::transaction(function () use ($game, $request): Game {
            $game = Game::query()->lockForUpdate()->findOrFail($game->id);
            $this->authorizeRoomCreator($game, $request);
            abort_if($game->status !== 'waiting', 409, 'La partida ya inició o terminó.');
            abort_if(count($game->players) >= 10, 409, 'La sala ya tiene el máximo de jugadores.');

            $players = $game->players;
            $players[] = [
                'name' => null,
                'score' => 0,
                'bet' => $players[0]['bet'],
                'token_hash' => null,
            ];
            $game->players = $players;
            $game->save();

            return $game;
        });

        $this->broadcastGameUpdate($game);

        return $this->gameResponse($game);
    }

    public function start(Game $game, Request $request): JsonResponse
    {
        $game = DB::transaction(function () use ($game, $request): Game {
            $game = Game::query()->lockForUpdate()->findOrFail($game->id);
            $this->authorizeRoomCreator($game, $request);
            abort_if($game->status !== 'waiting', 409, 'La partida ya inició o terminó.');

            $players = $game->players;

            while (
                $players !== []
                && empty($players[array_key_last($players)]['name'])
                && ! isset($players[array_key_last($players)]['token_hash'])
            ) {
                array_pop($players);
            }

            $joinedPlayers = array_filter(
                $players,
                static fn (array $player): bool => isset($player['token_hash'])
            );
            abort_if(count($joinedPlayers) < 2, 422, 'Se necesitan al menos dos jugadores unidos para iniciar.');
            abort_if(
                count($joinedPlayers) !== count($players),
                409,
                'Hay jugadores reservados que todavía no se han unido.'
            );

            $game->players = $players;
            $game->current_player_index = 0;
            $game->turn_accumulated = 0;
            $game->turn_started_at = now();
            $game->status = 'playing';
            $game->save();

            return $game;
        });

        $this->broadcastGameUpdate($game);

        return $this->gameResponse($game);
    }

    public function show(Game $game, Request $request): JsonResponse
    {
        [$game, $turnExpired] = DB::transaction(function () use ($game, $request): array {
            $game = Game::query()->lockForUpdate()->findOrFail($game->id);
            $this->authorizePlayer($game, $request);

            return [$game, $this->advanceTurnIfExpired($game)];
        });

        if ($turnExpired) {
            $this->broadcastGameUpdate($game);
        }

        return $this->gameResponse($game, turnExpired: $turnExpired);
    }

    public function messages(Game $game, Request $request): JsonResponse
    {
        $this->authorizePlayer($game, $request);

        $messages = $game->chatMessages()
            ->orderByDesc('id')
            ->limit(50)
            ->get()
            ->reverse()
            ->values()
            ->map(fn (ChatMessage $message): array => $this->chatMessageData($message));

        return response()->json(['messages' => $messages]);
    }

    public function sendMessage(Game $game, Request $request): JsonResponse
    {
        $input = $request->all();

        if (isset($input['message']) && is_string($input['message'])) {
            $input['message'] = trim($input['message']);
        }

        $validated = validator($input, [
            'message' => ['required', 'string', 'max:500'],
        ])->validate();
        $playerIndex = $this->authorizePlayer($game, $request);
        $message = $game->chatMessages()->create([
            'player_index' => $playerIndex,
            'player_name' => $game->players[$playerIndex]['name'],
            'message' => $validated['message'],
        ]);
        $messageData = $this->chatMessageData($message);

        ChatMessageSent::dispatch($game->id, $messageData);

        return response()->json(['message' => $messageData], 201);
    }

    public function authorizeBroadcasting(Game $game, Request $request): JsonResponse
    {
        $this->authorizePlayer($game, $request);

        $validated = $request->validate([
            'socket_id' => ['required', 'string', 'regex:/^\d+\.\d+$/'],
            'channel_name' => ['required', 'string', 'max:100'],
        ]);
        $channelName = 'private-games.'.$game->id;

        abort_unless(
            hash_equals($channelName, $validated['channel_name']),
            403,
            'No tienes acceso a esta sala.'
        );

        $broadcaster = Broadcast::connection('reverb');
        abort_unless(
            $broadcaster instanceof PusherBroadcaster,
            503,
            'El servicio de tiempo real no está disponible.'
        );

        $signature = $broadcaster->getPusher()->authorizeChannel(
            $channelName,
            $validated['socket_id']
        );

        return response()->json(json_decode($signature, true, flags: JSON_THROW_ON_ERROR));
    }

    public function roll(Game $game, GameDice $dice, Request $request): JsonResponse
    {
        [$game, $turnExpired] = DB::transaction(function () use ($game, $dice, $request): array {
            $game = Game::query()->lockForUpdate()->findOrFail($game->id);
            $playerIndex = $this->authorizePlayer($game, $request);
            $this->ensureGameIsPlaying($game);

            if ($this->advanceTurnIfExpired($game)) {
                return [$game, true];
            }

            $this->ensurePlayerHasTurn($game, $playerIndex);

            $players = $game->players;
            $currentPlayerIndex = $game->current_player_index;
            $currentPlayerScore = $players[$currentPlayerIndex]['score'];
            $pointsNeeded = $game->target_score - $currentPlayerScore - $game->turn_accumulated;
            $roll = $dice->roll();
            $game->last_roll = $roll;

            if ($roll === $pointsNeeded) {
                $players[$currentPlayerIndex]['score'] += $game->turn_accumulated + $roll;
                $game->players = $players;
                $game->turn_accumulated = 0;
                $game->status = 'finished';
                $game->winner = $players[$currentPlayerIndex]['name'];
                $game->turn_started_at = null;
            } elseif ($roll === 1 || $roll > $pointsNeeded) {
                $game->turn_accumulated = 0;
                $game->current_player_index = $this->nextPlayerIndex($game);
                $game->turn_started_at = now();
            } else {
                $game->turn_accumulated += $roll;
                $game->turn_started_at = now();
            }

            $game->save();

            return [$game, false];
        });

        $this->broadcastGameUpdate($game);

        return $this->gameResponse($game, turnExpired: $turnExpired);
    }

    public function hold(Game $game, Request $request): JsonResponse
    {
        [$game, $turnExpired] = DB::transaction(function () use ($game, $request): array {
            $game = Game::query()->lockForUpdate()->findOrFail($game->id);
            $playerIndex = $this->authorizePlayer($game, $request);
            $this->ensureGameIsPlaying($game);

            if ($this->advanceTurnIfExpired($game)) {
                return [$game, true];
            }

            $this->ensurePlayerHasTurn($game, $playerIndex);

            abort_if($game->turn_accumulated < 1, 422, 'No hay puntos del turno para guardar.');

            $players = $game->players;
            $currentPlayerIndex = $game->current_player_index;
            $players[$currentPlayerIndex]['score'] += $game->turn_accumulated;

            $game->players = $players;
            $game->turn_accumulated = 0;

            if ($players[$currentPlayerIndex]['score'] >= $game->target_score) {
                $game->status = 'finished';
                $game->winner = $players[$currentPlayerIndex]['name'];
                $game->turn_started_at = null;
            } else {
                $game->current_player_index = $this->nextPlayerIndex($game);
                $game->turn_started_at = now();
            }

            $game->save();

            return [$game, false];
        });

        $this->broadcastGameUpdate($game);

        return $this->gameResponse($game, turnExpired: $turnExpired);
    }

    private function authorizePlayer(Game $game, Request $request): int
    {
        $playerIndex = filter_var($request->header('X-Player-Index'), FILTER_VALIDATE_INT);
        abort_unless(
            is_int($playerIndex) && isset($game->players[$playerIndex]),
            403,
            'No tienes acceso a esta partida.'
        );

        $playerToken = $request->bearerToken();
        $tokenHash = $game->players[$playerIndex]['token_hash'] ?? null;
        abort_unless(
            is_string($playerToken)
                && is_string($tokenHash)
                && hash_equals($tokenHash, hash('sha256', $playerToken)),
            403,
            'No tienes acceso a esta partida.'
        );

        return $playerIndex;
    }

    private function ensurePlayerHasTurn(Game $game, int $playerIndex): void
    {
        abort_if($game->current_player_index !== $playerIndex, 403, 'No es tu turno.');
    }

    private function authorizeRoomCreator(Game $game, Request $request): void
    {
        abort_unless(
            $this->authorizePlayer($game, $request) === 0,
            403,
            'Solo el creador de la sala puede realizar esta acción.'
        );
    }

    private function gameResponse(
        Game $game,
        ?string $playerToken = null,
        ?int $playerIndex = null,
        int $status = 200,
        bool $turnExpired = false
    ): JsonResponse {
        $gameData = $this->publicGameData($game);

        $response = ['game' => $gameData];

        if ($playerToken !== null) {
            $response['player_token'] = $playerToken;
            $response['player_index'] = $playerIndex;
        }

        if ($turnExpired) {
            $response['turn_expired'] = true;
        }

        return response()->json($response, $status);
    }

    private function publicGameData(Game $game): array
    {
        $gameData = $game->toArray();
        $gameData['players'] = array_map(static function (array $player): array {
            $player['joined'] = isset($player['token_hash']);
            unset($player['token_hash']);

            return $player;
        }, $game->players);

        return $gameData;
    }

    private function broadcastGameUpdate(Game $game): void
    {
        GameUpdated::dispatch($game->id, $this->publicGameData($game));
    }

    private function chatMessageData(ChatMessage $message): array
    {
        return [
            'id' => $message->id,
            'player_name' => $message->player_name,
            'message' => $message->message,
            'created_at' => $message->created_at->toISOString(),
        ];
    }

    private function generateJoinCode(): string
    {
        do {
            $joinCode = Str::upper(Str::random(8));
        } while (Game::query()->where('join_code', $joinCode)->exists());

        return $joinCode;
    }

    private function ensureGameIsPlaying(Game $game): void
    {
        abort_if($game->status === 'waiting', 409, 'La partida todavía está esperando jugadores.');
        abort_if($game->status !== 'playing', 409, 'La partida ya terminó.');
    }

    private function advanceTurnIfExpired(Game $game): bool
    {
        if ($game->status !== 'playing') {
            return false;
        }

        if ($game->turn_started_at === null) {
            $game->turn_started_at = now();
            $game->save();

            return false;
        }

        if ($game->turn_started_at->greaterThan(now()->subSeconds(self::TURN_DURATION_SECONDS))) {
            return false;
        }

        $game->turn_accumulated = 0;
        $game->current_player_index = $this->nextPlayerIndex($game);
        $game->turn_started_at = now();
        $game->save();

        return true;
    }

    private function nextPlayerIndex(Game $game): int
    {
        return ($game->current_player_index + 1) % count($game->players);
    }
}
