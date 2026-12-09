## El Ambicioso — Project Context & Rules

- **Stack:** Laravel 13 (API REST in `routes/api.php`), SQLite (`database/database.sqlite`), React + Vite (`@vitejs/plugin-react`), Tailwind CSS v4.
- **Game Domain (Pig Dice):**
    - 2 to 10 players per match; custom `target_score` (10–1000).
    - State stored in `games` table (`players` JSON `[{name, score}]`, `current_player_index`, `turn_accumulated`, `last_roll`, `status`, `winner`).
    - `POST /api/games` creates match; `POST /api/games/{game}/roll` rolls 1–6 (rolling `1` resets `turn_accumulated` to `0` and advances turn); `POST /api/games/{game}/hold` banks points and checks win condition.
- **Efficiency Rules (Low Token Usage):**
    - Do NOT scan `.ai/rules` or run `grep` unless explicitly asked.
    - Edit only the specific files requested; keep explanations concise.
    - Use relative API paths (`/api/games`) in React so both local (`php artisan serve` + `npm run dev`) and production deployments work seamlessly.
