<?php

namespace App\Support;

class GameDice
{
    public function roll(): int
    {
        return random_int(1, 6);
    }
}
