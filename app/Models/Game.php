<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Game extends Model
{
    protected $fillable = [
        'target_score',
        'players',
        'current_player_index',
        'turn_accumulated',
        'last_roll',
        'status',
        'winner',
    ];

    protected $casts = [
        'target_score' => 'integer',
        'players' => 'array',
        'current_player_index' => 'integer',
        'turn_accumulated' => 'integer',
        'last_roll' => 'integer',
    ];
}
