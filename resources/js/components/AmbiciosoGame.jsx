import { useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL ?? '';
const LOSS_MESSAGES = [
    '¡Ajá, mi llave, {player}! Ese uno se llevó tus puntos de paseo.',
    '¡Ave María, pues, {player}! Qué susto tan berraco; el dado te dejó viendo un chispero, parcero.',
    '¡Eche, compae, {player}! Ese turno se fue y no dejó ni el vuelto.',
];
const WIN_MESSAGES = [
    '¡Ajá, mi llave, {player}! Te llevaste el premio completico: {prize}.',
    '¡Qué verraquera, {player}! Te llevaste el premio completico, parcero: {prize}.',
    '¡Eche, compae, {player}! Ese premio se fue contigo: {prize}.',
];
const CONFETTI_COLORS = ['#fbbf24', '#fb7185', '#34d399', '#60a5fa', '#f8fafc'];
const copFormatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
});

function randomMessage(messages) {
    return messages[Math.floor(Math.random() * messages.length)];
}

function formatCOP(amount) {
    return copFormatter.format(amount);
}

function getTotalPot(players) {
    return players.reduce((total, player) => total + Number(player.bet ?? 0), 0);
}

async function postJson(path, body = {}) {
    const response = await fetch(`${API_URL}/api${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
    });

    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error(response.ok
            ? 'La API devolvió una respuesta inválida.'
            : `La solicitud falló (HTTP ${response.status}).`);
    }

    if (!response.ok) {
        const validationMessage = data.errors
            ? Object.values(data.errors).flat().join(' ')
            : null;
        throw new Error(validationMessage ?? data.message ?? 'No se pudo completar la acción.');
    }

    return data.game ?? data;
}

function VictoryEffects() {
    return (
        <div className="victory-effects" aria-hidden="true">
            <span className="firework-burst" />
            <span className="firework-burst" />
            <span className="firework-burst" />
            {Array.from({ length: 36 }, (_, index) => (
                <span
                    key={index}
                    className="confetti-piece"
                    style={{
                        left: `${(index * 37) % 100}%`,
                        backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
                        animationDelay: `${(index % 9) * 0.12}s`,
                        animationDuration: `${2.8 + (index % 5) * 0.2}s`,
                    }}
                />
            ))}
        </div>
    );
}

function GameFooter() {
    return (
        <footer className="mx-auto mt-auto flex w-full max-w-5xl items-center justify-center gap-2 pt-8 text-center text-xs text-white/75">
            <img src="/images/ambicioso-logo.png" alt="" className="h-8 w-8 object-contain" />
            <p>© {new Date().getFullYear()} El Ambicioso. Todos los derechos reservados.</p>
        </footer>
    );
}

export default function AmbiciosoGame() {
    const [players, setPlayers] = useState(['', '']);
    const [targetScore, setTargetScore] = useState(100);
    const [betPerPlayer, setBetPerPlayer] = useState('');
    const [game, setGame] = useState(null);
    const [loading, setLoading] = useState(false);
    const [isRolling, setIsRolling] = useState(false);
    const [error, setError] = useState('');
    const [announcement, setAnnouncement] = useState(null);
    const [announcementId, setAnnouncementId] = useState(0);

    const currentPlayer = game?.players?.[game.current_player_index];
    const hasWinner = game?.status === 'finished';
    const registrationPot = players.length * (Number(betPerPlayer) || 0);
    const totalPot = game ? getTotalPot(game.players) : 0;

    function updatePlayer(index, name) {
        setPlayers((current) => current.map((player, i) => (i === index ? name : player)));
    }

    function addPlayer() {
        if (players.length < 10) setPlayers((current) => [...current, '']);
    }

    function removePlayer(index) {
        if (players.length > 2) {
            setPlayers((current) => current.filter((_, i) => i !== index));
        }
    }

    async function runAction(action) {
        setLoading(true);
        setError('');
        setAnnouncement(null);

        try {
            const updatedGame = await action();
            setGame(updatedGame);
            if (updatedGame.status === 'finished') {
                showAnnouncement('win', updatedGame.winner, getTotalPot(updatedGame.players));
            }
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setLoading(false);
        }
    }

    async function rollDice() {
        const previousPlayerIndex = game.current_player_index;

        setLoading(true);
        setIsRolling(true);
        setError('');
        setAnnouncement(null);

        try {
            const [updatedGame] = await Promise.all([
                postJson(`/games/${game.id}/roll`),
                new Promise((resolve) => window.setTimeout(resolve, 750)),
            ]);
            setGame(updatedGame);

            if (updatedGame.status === 'finished') {
                showAnnouncement('win', updatedGame.winner, getTotalPot(updatedGame.players));
            } else if (updatedGame.current_player_index !== previousPlayerIndex) {
                showAnnouncement('loss', game.players[previousPlayerIndex].name);
            }
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsRolling(false);
            setLoading(false);
        }
    }

    function showAnnouncement(type, playerName, prize = 0) {
        const messages = type === 'win' ? WIN_MESSAGES : LOSS_MESSAGES;
        const message = randomMessage(messages)
            .replace('{player}', playerName)
            .replace('{prize}', formatCOP(prize));

        setAnnouncementId((currentId) => currentId + 1);
        setAnnouncement({
            id: announcementId + 1,
            type,
            message,
        });
    }

    function startGame(event) {
        event.preventDefault();
        runAction(() => postJson('/games', {
            target_score: Number(targetScore),
            bet_per_player: Number(betPerPlayer),
            players: players.map((name) => name.trim()),
        }));
    }

    function resetGame() {
        setGame(null);
        setError('');
        setAnnouncement(null);
        setPlayers(['', '']);
        setTargetScore(100);
        setBetPerPlayer('');
    }

    if (!game) {
        return (
            <main className="game-screen flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10 text-slate-100">
                <section className="mx-auto w-full max-w-xl rounded-3xl border border-white/15 bg-slate-950/85 p-6 shadow-2xl backdrop-blur-md sm:p-10">
                    <header className="flex items-center gap-4">
                        <img
                            src="/images/ambicioso-logo.png"
                            alt="Logo de El Ambicioso"
                            className="h-16 w-16 shrink-0 object-contain"
                        />
                        <div>
                            <p className="text-sm font-bold uppercase tracking-[0.3em] text-amber-400">Juego de dados</p>
                            <h1 className="mt-1 text-4xl font-black tracking-tight">El Ambicioso</h1>
                        </div>
                    </header>
                    <p className="mt-3 text-slate-300">Tira, arriesga o guarda antes de que salga un uno.</p>

                    <form className="mt-8 space-y-6" onSubmit={startGame}>
                        <label className="block">
                            <span className="mb-2 block text-sm font-semibold text-slate-300">Puntuación objetivo</span>
                            <input
                                type="number"
                                min="10"
                                max="1000"
                                required
                                value={targetScore}
                                onChange={(event) => setTargetScore(event.target.value)}
                                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                            />
                        </label>

                        <label className="block">
                            <span className="mb-2 block text-sm font-semibold text-slate-300">Apuesta fija por jugador (COP)</span>
                            <input
                                type="number"
                                min="1"
                                max="1000000000"
                                step="1"
                                required
                                value={betPerPlayer}
                                onChange={(event) => setBetPerPlayer(event.target.value)}
                                placeholder="Ej. 5000"
                                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                            />
                        </label>

                        <div>
                            <div className="mb-3 flex items-center justify-between">
                                <span className="text-sm font-semibold text-slate-300">Jugadores ({players.length}/10)</span>
                                <button
                                    type="button"
                                    onClick={addPlayer}
                                    disabled={players.length >= 10 || loading}
                                    className="text-sm font-bold text-amber-400 transition hover:text-amber-300 disabled:opacity-40"
                                >
                                    + Agregar jugador
                                </button>
                            </div>
                            <div className="space-y-3">
                                {players.map((name, index) => (
                                    <div key={index} className="flex gap-2">
                                        <input
                                            type="text"
                                            required
                                            maxLength="80"
                                            value={name}
                                            onChange={(event) => updatePlayer(index, event.target.value)}
                                            placeholder={`Nombre del jugador ${index + 1}`}
                                            aria-label={`Nombre del jugador ${index + 1}`}
                                            className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 outline-none transition placeholder:text-slate-500 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => removePlayer(index)}
                                            disabled={players.length <= 2 || loading}
                                            aria-label={`Eliminar jugador ${index + 1}`}
                                            className="rounded-xl border border-slate-700 px-3 text-slate-400 transition hover:border-rose-500 hover:text-rose-400 disabled:opacity-30"
                                        >
                                            ×
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-4">
                            <div>
                                <p className="text-sm font-bold text-amber-100">Premio acumulado</p>
                                <p className="mt-1 text-xs text-amber-100/70">{players.length} jugadores × {formatCOP(Number(betPerPlayer) || 0)}</p>
                            </div>
                            <p className="text-right text-xl font-black text-amber-300">{formatCOP(registrationPot)}</p>
                        </div>

                        {error && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</p>}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-xl bg-amber-400 px-5 py-3.5 font-black text-slate-950 transition hover:bg-amber-300 disabled:cursor-wait disabled:opacity-60"
                        >
                            {loading ? 'Iniciando...' : 'Iniciar partida'}
                        </button>
                    </form>
                </section>
                <GameFooter />
            </main>
        );
    }

    return (
        <main className="game-screen flex min-h-screen flex-col px-4 py-8 text-slate-100 sm:py-12">
            {hasWinner && <VictoryEffects />}
            <section className="mx-auto max-w-5xl">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <img
                            src="/images/ambicioso-logo.png"
                            alt="Logo de El Ambicioso"
                            className="h-14 w-14 shrink-0 object-contain"
                        />
                        <div>
                            <p className="text-sm font-bold uppercase tracking-[0.3em] text-amber-400">Partida en curso</p>
                            <h1 className="mt-1 text-4xl font-black tracking-tight">El Ambicioso</h1>
                        </div>
                    </div>
                    <div className="rounded-2xl border border-slate-800 bg-slate-900 px-5 py-3 text-right">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Meta</p>
                        <p className="text-2xl font-black text-amber-400">{game.target_score}</p>
                    </div>
                    <div className="rounded-2xl border border-amber-400/30 bg-slate-900 px-5 py-3 text-right">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Premio total</p>
                        <p className="text-xl font-black text-amber-300">{formatCOP(totalPot)}</p>
                    </div>
                </header>

                {hasWinner ? (
                    <div className="mt-8 rounded-3xl border border-amber-400/40 bg-gradient-to-br from-amber-400/20 to-slate-900 p-8 text-center sm:p-12">
                        <p className="text-sm font-bold uppercase tracking-[0.3em] text-amber-300">Tenemos ganador</p>
                        <h2 className="mt-3 text-4xl font-black sm:text-5xl">¡{game.winner}!</h2>
                        <p className="mt-3 text-slate-300">Ha alcanzado la meta de {game.target_score} puntos.</p>
                        <p className="mt-5 text-sm font-bold uppercase tracking-wider text-amber-200">Premio ganado</p>
                        <p className="mt-1 text-3xl font-black text-amber-300">{formatCOP(totalPot)}</p>
                        <p className="mt-1 text-xs text-slate-400">Premio total aportado por todos los jugadores.</p>
                        <button onClick={resetGame} className="mt-7 rounded-xl bg-amber-400 px-6 py-3 font-black text-slate-950 transition hover:bg-amber-300">
                            Nueva partida
                        </button>
                    </div>
                ) : (
                    <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
                        <section className="rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
                            <p className="text-sm font-semibold text-slate-400">Turno de</p>
                            <h2 className="mt-1 truncate text-3xl font-black text-amber-300">{currentPlayer?.name}</h2>

                            <div className="mt-7 grid grid-cols-2 gap-3">
                                <div className="rounded-2xl bg-slate-800 p-4">
                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Dado</p>
                                    <div
                                        aria-live="polite"
                                        className={`mt-2 flex h-16 w-16 items-center justify-center rounded-2xl text-4xl font-black shadow-lg ${game.last_roll === 1 ? 'bg-rose-500 text-white shadow-rose-500/20' : 'bg-white text-slate-950 shadow-white/10'} ${isRolling ? 'dice-roll' : ''}`}
                                    >
                                        {game.last_roll ?? '—'}
                                    </div>
                                </div>
                                <div className="rounded-2xl border border-amber-400/20 bg-amber-400/10 p-4">
                                    <p className="text-xs font-bold uppercase tracking-wider text-amber-200/70">En riesgo</p>
                                    <p className="mt-2 text-3xl font-black text-amber-300">{game.turn_accumulated}</p>
                                </div>
                            </div>

                            {error && <p role="alert" className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</p>}

                            <div className="mt-6 grid grid-cols-2 gap-3">
                                <button
                                    onClick={rollDice}
                                    disabled={loading || hasWinner}
                                    className="rounded-xl bg-amber-400 px-4 py-3 font-black text-slate-950 transition hover:bg-amber-300 disabled:cursor-wait disabled:opacity-50"
                                >
                                    {isRolling ? 'Tirando...' : loading ? 'Cargando...' : 'Tirar dado'}
                                </button>
                                <button
                                    onClick={() => runAction(() => postJson(`/games/${game.id}/hold`))}
                                    disabled={loading || game.turn_accumulated === 0 || hasWinner}
                                    className="rounded-xl border border-slate-600 px-4 py-3 font-bold transition hover:border-emerald-400 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Guardar puntos
                                </button>
                            </div>
                        </section>

                        <section className="rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
                            <div className="mb-5 flex items-center justify-between">
                                <h2 className="text-xl font-black">Marcador</h2>
                                <span className="text-sm text-slate-400">{game.players.length} jugadores</span>
                            </div>
                            <div className="space-y-3">
                                {game.players.map((player, index) => {
                                    const progress = Math.min(100, (player.score / game.target_score) * 100);
                                    const isCurrent = index === game.current_player_index && !hasWinner;

                                    return (
                                        <article key={`${player.name}-${index}`} className={`rounded-2xl border p-4 transition ${isCurrent ? 'border-amber-400/50 bg-amber-400/5' : 'border-slate-800 bg-slate-950/50'}`}>
                                            <div className="flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <h3 className="truncate font-bold">{player.name}</h3>
                                                {isCurrent && <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-amber-300">Turno</span>}
                                            </div>
                                            <p className="mt-1 text-xs text-slate-400">Apuesta: {formatCOP(player.bet ?? 0)}</p>
                                        </div>
                                                <p className="shrink-0 text-xl font-black">{player.score}<span className="ml-1 text-xs font-medium text-slate-500">pts</span></p>
                                            </div>
                                            <div
                                                className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800"
                                                role="progressbar"
                                                aria-label={`Progreso de ${player.name}`}
                                                aria-valuenow={player.score}
                                                aria-valuemin="0"
                                                aria-valuemax={game.target_score}
                                            >
                                                <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-500" style={{ width: `${progress}%` }} />
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    </div>
                )}

                {announcement && (
                    <section
                        key={announcement.id}
                        role="status"
                        className={`game-announcement mt-6 rounded-3xl border p-6 text-center shadow-2xl backdrop-blur-md sm:p-8 ${announcement.type === 'win' ? 'border-amber-300/50 bg-amber-400/15' : 'border-rose-300/40 bg-slate-950/85'}`}
                    >
                        <p className={`text-xs font-black uppercase tracking-[0.3em] sm:text-sm ${announcement.type === 'win' ? 'text-amber-200' : 'text-rose-200'}`}>
                            {announcement.type === 'win' ? '¡Celebración!' : '¡Turno perdido!'}
                        </p>
                        <h2 className={`mt-3 text-2xl font-black leading-tight sm:text-4xl ${announcement.type === 'win' ? 'text-amber-100' : 'text-white'}`}>
                            {announcement.message}
                        </h2>
                    </section>
                )}
            </section>
            <GameFooter />
        </main>
    );
}
