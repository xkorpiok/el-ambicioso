<?php

use App\Http\Controllers\Api\GameController;
use Illuminate\Support\Facades\Route;

Route::post('/games/join', [GameController::class, 'join']);
Route::post('/games', [GameController::class, 'store']);
Route::post('/games/{game}/players', [GameController::class, 'addPlayerSlot']);
Route::post('/games/{game}/start', [GameController::class, 'start']);
Route::get('/games/{game}', [GameController::class, 'show']);
Route::get('/games/{game}/messages', [GameController::class, 'messages']);
Route::post('/games/{game}/messages', [GameController::class, 'sendMessage'])->middleware('throttle:30,1');
Route::post('/games/{game}/broadcasting/auth', [GameController::class, 'authorizeBroadcasting'])
    ->middleware('throttle:120,1');
Route::post('/games/{game}/roll', [GameController::class, 'roll']);
Route::post('/games/{game}/hold', [GameController::class, 'hold']);
