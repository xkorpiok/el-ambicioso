<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Game;
use App\Support\GameDice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class GameController extends Controller
{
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
            'players' => ['required', 'array', 'min:2', 'max:10'],
            'players.*' => ['required', 'string', 'min:1', 'max:80'],
        ])->validate();

        $game = Game::create([
            'target_score' => $validated['target_score'],
            'players' => array_map(
                static fn (string $name) => [
                    'name' => $name,
                    'score' => 0,
                    'bet' => $validated['bet_per_player'],
                ],
                $validated['players']
            ),
            'current_player_index' => 0,
            'turn_accumulated' => 0,
            'status' => 'playing',
        ]);

        return response()->json(['game' => $game], 201);
    }

    public function roll(Game $game, GameDice $dice): JsonResponse
    {
        $game = DB::transaction(function () use ($game, $dice) {
            $game = Game::query()->lockForUpdate()->findOrFail($game->id);
            $this->ensureGameIsPlaying($game);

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
            } elseif ($roll === 1 || $roll > $pointsNeeded) {
                $game->turn_accumulated = 0;
                $game->current_player_index = $this->nextPlayerIndex($game);
            } else {
                $game->turn_accumulated += $roll;
            }

            $game->save();

            return $game;
        });

        return response()->json(['game' => $game]);
    }

    public function hold(Game $game): JsonResponse
    {
        $game = DB::transaction(function () use ($game) {
            $game = Game::query()->lockForUpdate()->findOrFail($game->id);
            $this->ensureGameIsPlaying($game);

            abort_if($game->turn_accumulated < 1, 422, 'No hay puntos del turno para guardar.');

            $players = $game->players;
            $currentPlayerIndex = $game->current_player_index;
            $players[$currentPlayerIndex]['score'] += $game->turn_accumulated;

            $game->players = $players;
            $game->turn_accumulated = 0;

            if ($players[$currentPlayerIndex]['score'] >= $game->target_score) {
                $game->status = 'finished';
                $game->winner = $players[$currentPlayerIndex]['name'];
            } else {
                $game->current_player_index = $this->nextPlayerIndex($game);
            }

            $game->save();

            return $game;
        });

        return response()->json(['game' => $game]);
    }

    private function ensureGameIsPlaying(Game $game): void
    {
        abort_if($game->status !== 'playing', 409, 'La partida ya ha terminado.');
    }

    private function nextPlayerIndex(Game $game): int
    {
        return ($game->current_player_index + 1) % count($game->players);
    }
}
