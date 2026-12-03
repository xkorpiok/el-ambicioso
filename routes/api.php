<?php

use App\Http\Controllers\Api\GameController;
use Illuminate\Support\Facades\Route;

Route::post('/games', [GameController::class, 'store']);
Route::post('/games/{game}/roll', [GameController::class, 'roll']);
Route::post('/games/{game}/hold', [GameController::class, 'hold']);
