<?php

namespace App\Models;

use Database\Factories\GameFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Game extends Model
{
    /** @use HasFactory<GameFactory> */
    use HasFactory;

    protected $fillable = [
        'join_code',
        'target_score',
        'players',
        'current_player_index',
        'turn_accumulated',
        'turn_started_at',
        'last_roll',
        'status',
        'winner',
    ];

    protected $casts = [
        'target_score' => 'integer',
        'players' => 'array',
        'current_player_index' => 'integer',
        'turn_accumulated' => 'integer',
        'turn_started_at' => 'datetime',
        'last_roll' => 'integer',
    ];

    public function chatMessages(): HasMany
    {
        return $this->hasMany(ChatMessage::class);
    }
}
