import { useEffect, useState } from 'react';
import GameChat from './GameChat';
import { getJson, postJson } from '../api';
const PLAYER_SESSION_KEY = 'ambicioso.player-session';
const LOSS_MESSAGES = [
    '¡Eche, qué sal tan brava tienes hoy!',
    '¡Pailas, mi hermano, ahí no fue!',
    '¡Qué visaje tan malo, te salaste!',
    '¡Ay juemadre, se te volteó la arepa!',
    '¡Pingo tiro tan malo, mano!',
    '¡Te tocó chupar banca en esta ronda!',
    '¡Ni con agua bendita se arregla ese dado!',
    '¡Qué hueso de lanzamiento, mi llave!',
    '¡Perdiste el año con ese tiro, sumercé!',
    '¡Te fuiste en blanco, mi pez!',
    '¡Qué embarrada, oís, estabas tan cerca!',
    '¡Se te aguó la fiesta en este turno!',
    '¡Ese dado te traicionó feo, compadre!',
    '¡Mala leche, socio, será en la próxima!',
    '¡Te quedaste viendo un chispero!',
    '¡No pegás una ni por equivocación!',
    '¡Qué pálida la que te acabas de pegar!',
    '¡Te dieron sopa y seco en este turno!',
    '¡Achachay, qué frío tienes en esa mano!',
    '¡Se cayó el sistema en esa muñeca!',
    '¡Paila, hermano, a llorar al mono de la pila!',
    '¡Qué tiro tan chimbo, parcero!',
    '¡Te fuiste de jeta con ese número!',
    '¡Cule salazón la que te cargas!',
    '¡Hoy no es tu día, mi chino!',
    '¡Ese dado venía cuadrado pa\' perder!',
    '¡Qué bajonazo, venías tan bien!',
    '¡Te tocó mirar pa\'l techo esta vez!',
    '¡Más salado que sobaco de marinero!',
    '¡Se te chispoteó la jugada!',
    '¡Qué pecao, mijo, casi pero no!',
    '¡Pasaste con más pena que gloria!',
    '¡Te dejaron viendo pa\'l páramo!',
    '¡Qué tiro tan flojo, pariente!',
    '¡Ahí quedó el que mucho sabía!',
    '¡Se te quemó el pan en la puerta del horno!',
    '¡Qué boleta de tiro, mi socio!',
    '¡Te madrugaron y te quitaron el turno!',
    '¡Ese dado no te quiere hoy, vale!',
    '¡Blanqueado total en esta ronda!',
    '¡Qué piedra, hermano, ese dado estaba mal puesto!',
    '¡Te fuiste sin pena ni gloria!',
    '¡Ay hombre, qué mala pata!',
    '¡Toca que te hagas un baño de ruda!',
    '¡Ni modo, sumercé, a aguantar!',
    '¡Qué desastre de lanzamiento!',
    '¡Te comieron el mandado en este turno!',
    '¡Ese dado te dio la espalda!',
    '¡Pailander, mi hermano, sigue intentando!',
    '¡Se te cayó la estantería con ese tiro!',
];
const CONTINUE_MESSAGES = [
    '¡Avemaría pues, qué mano tan caliente!',
    '¡Qué tirote tan bárbaro, mi llave!',
    '¡Uy, qué chimba de jugada, parcero!',
    '¡Eche, ese dado tiene imán o qué!',
    '¡A lo bien que la sacaste del estadio!',
    '¡Qué berraquera de tiro, sumercé!',
    '¡Esa sí fue una jugada de lujo, oís!',
    '¡Coronaste ese turno como los grandes!',
    '¡Juepucha, mano de santo pa\' los dados!',
    '¡Qué calidad, mi pez, sigue así!',
    '¡Ese dado te obedeció como perrito regañado!',
    '¡Bárbaro, brother, puro talento!',
    '¡Te fajaste con ese lanzamiento, hermano!',
    '¡Qué belleza, ni mandado a hacer!',
    '¡Así es que se juega, sin miedo al éxito!',
    '¡De rechupete ese punto, compadre!',
    '¡Le pegaste al perro con ese tiro!',
    '¡Qué nivel, mi hermano, estás volando!',
    '¡Tan de buenas que si te caes, caes parado!',
    '¡Toma pa\' que lleves, pues!',
    '¡Ese turno fue puro caviar!',
    '¡Qué visaje de suerte te cargás hoy!',
    '¡Te luciste como en feria de pueblo!',
    '¡Cule tiro bacano, compa!',
    '¡Hágale sin mente que va ganando!',
    '¡Qué pulso tan fino, mi chino!',
    '¡Ese dado cayó paradito donde era!',
    '¡Qué elegancia la de Francia con ese tiro!',
    '¡La rompiste toda en esta ronda!',
    '¡Ay hombre, qué mano tan bendecida!',
    '¡Eso es jugar con categoría, papá!',
    '¡Qué nota de jugada, te pasaste!',
    '¡Bien jugado, mijo, así me gusta!',
    '¡Ese lanzamiento valió oro!',
    '¡Estás on fire, mi socio!',
    '¡Qué golpe de suerte tan sabroso!',
    '¡Ni el mejor tahúr tira así!',
    '¡Sumercé hoy vino fue a ganar!',
    '¡Qué tino el tuyo, pariente!',
    '¡A cobrar se dijo, que ese punto es tuyo!',
    '¡Tremendo batacazo acabas de dar!',
    '¡Juega bonito el pelao!',
    '¡Puro flow en esa muñeca!',
    '¡Te salió redondita la jugada!',
    '¡Qué mano tan dulce para el azar!',
    '¡Achachay, qué tiro tan bueno!',
    '¡Eso, mi rey, demostrando quién manda!',
    '¡Qué jugada tan bacana, mi hermano!',
    '¡Limpio y sin despeinarte!',
    '¡Seguí así que vas derecho pa\' la gloria!',
];
const WIN_MESSAGES = [
    '¡Coronaste, papá! ¡Eres el rey de los dados!',
    '¡Qué chimba de victoria, parcero, sos un duro!',
    '¡La sacaste del estadio, campeón!',
    '¡A lo bien que nadie te pudo parar hoy!',
    '¡Victoria total, mi llave, a celebrar se dijo!',
    '¡Qué berraquera de partida, sumercé es el mejor!',
    '¡Les pasaste por encima a todos, oís!',
    '¡Campeón de campeones, mano!',
    '¡Hoy los dados tenían tu nombre escrito!',
    '¡Barriste la mesa completa, mi hermano!',
    '¡Qué nivel tan absurdo, ganaste sobrado!',
    '¡Eche, nadie te llega ni a los talones!',
    '¡Se acabó esta vaina, ya tenemos ganador!',
    '¡La rompiste toda, mi socio, qué partida!',
    '¡Te llevaste el botín completo, pariente!',
    '¡Avemaría, qué repasada les pegaste!',
    '¡Puro talento y cero suerte, qué crack!',
    '¡El trono de los dados es tuyo!',
    '¡Qué triunfo tan sabroso, compadre!',
    '¡Jugaste como los dioses, hermano!',
    '¡Apague y vámonos que ya ganó el patrón!',
    '¡Nadie pudo con tu flow hoy, mi pez!',
    '¡Qué cátedra de juego acabas de dar!',
    '¡Invicto y sin despeinarte, qué crack!',
    '¡Cule victoria tan bacana, mi llave!',
    '¡Sumercé hoy dio fue clase magistral!',
    '¡Te alzaste con la gloria, mijo!',
    '¡Sopa y seco les diste a todos!',
    '¡Qué mano tan prodigiosa, ganaste en buena lid!',
    '¡Los dejaste viendo un chispero a todos!',
    '¡El maestro de los dados ha hablado!',
    '¡Victoria aplastante, mi hermano!',
    '¡No dejaste ni las migajas en la mesa!',
    '¡Qué espectáculo de partida, felicitaciones!',
    '¡Te coronaste con broche de oro!',
    '¡Hoy te levantaste con el pie derecho, vale!',
    '¡Aplausos de pie para el nuevo campeón!',
    '¡Nadie te quita esa corona hoy!',
    '¡Dominaste la mesa de principio a fin!',
    '¡Qué orgullo, hermano, ganaste como los grandes!',
    '¡Se cerró el telón, tú eres el ganador!',
    '¡Pura magia en esos dados, campeón!',
    '¡Les diste una lección que no van a olvidar!',
    '¡Qué triunfo tan elegante, sumercé!',
    '¡En la cima del podio, como debe ser!',
    '¡Te llevaste todos los aplausos y la victoria!',
    '¡Imparable de principio a fin!',
    '¡Qué partidazo te mandaste, crack!',
    '¡Hoy nadie te hacía sombra en esta mesa!',
    '¡Ganador indiscutible! ¡Que suene la música!',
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
    const [playerToken, setPlayerToken] = useState(null);
    const [myPlayerIndex, setMyPlayerIndex] = useState(null);
    const [joinMode, setJoinMode] = useState(() => new URLSearchParams(window.location.search).has('join'));
    const [joinCode, setJoinCode] = useState(() => new URLSearchParams(window.location.search).get('join') ?? '');
    const [joinName, setJoinName] = useState('');
    const [creatorName, setCreatorName] = useState('');
    const [maxPlayers, setMaxPlayers] = useState(2);
    const [loading, setLoading] = useState(false);
    const [isRolling, setIsRolling] = useState(false);
    const [error, setError] = useState('');
    const [announcement, setAnnouncement] = useState(null);
    const [announcementId, setAnnouncementId] = useState(0);
    const [copied, setCopied] = useState(false);
    const [clockNow, setClockNow] = useState(Date.now());

    const currentPlayer = game?.players?.[game.current_player_index];
    const hasWinner = game?.status === 'finished';
    const isMyTurn = myPlayerIndex === game?.current_player_index;
    const joinedPlayerCount = game?.players?.filter((player) => player.joined).length ?? 0;
    const registrationPot = maxPlayers * (Number(betPerPlayer) || 0);
    const totalPot = game ? getTotalPot(game.players) : 0;
    const turnDeadline = game?.turn_started_at
        ? Date.parse(game.turn_started_at) + 20000
        : null;
    const turnSecondsRemaining = turnDeadline
        ? Math.max(0, Math.ceil((turnDeadline - clockNow) / 1000))
        : 20;

    useEffect(() => {
        let isActive = true;

        async function restorePlayerSession() {
            if (new URLSearchParams(window.location.search).has('join')) {
                return;
            }

            try {
                const storedSession = window.sessionStorage.getItem(PLAYER_SESSION_KEY);

                if (!storedSession) {
                    return;
                }

                const session = JSON.parse(storedSession);
                const response = await getJson(
                    `/games/${session.gameId}`,
                    session.playerToken,
                    session.playerIndex
                );

                if (!isActive) {
                    return;
                }

                setGame(response.game);
                setPlayerToken(session.playerToken);
                setMyPlayerIndex(session.playerIndex);
            } catch (requestError) {
                if (isActive) {
                    setError(requestError.message);
                }
            }
        }

        restorePlayerSession();

        return () => {
            isActive = false;
        };
    }, []);

    useEffect(() => {
        if (game?.status !== 'playing') {
            return undefined;
        }

        const interval = window.setInterval(() => setClockNow(Date.now()), 1000);

        return () => window.clearInterval(interval);
    }, [game?.status, game?.turn_started_at]);

    useEffect(() => {
        if (game?.status !== 'playing' || !game.turn_started_at || !playerToken) {
            return undefined;
        }

        let isActive = true;
        let timeoutId;

        async function refreshExpiredTurn() {
            try {
                const response = await getJson(`/games/${game.id}`, playerToken, myPlayerIndex);

                if (!isActive) {
                    return;
                }

                if (response.turn_expired) {
                    showAnnouncement('loss');
                    setError('Se agotó el tiempo del turno; pasó al siguiente jugador.');
                }

                setGame(response.game);

                if (
                    response.game.status === 'playing'
                    && response.game.turn_started_at === game.turn_started_at
                ) {
                    timeoutId = window.setTimeout(refreshExpiredTurn, 1000);
                }
            } catch (requestError) {
                if (isActive) {
                    setError(requestError.message);
                    timeoutId = window.setTimeout(refreshExpiredTurn, 1000);
                }
            }
        }

        const deadline = Date.parse(game.turn_started_at) + 20000;
        timeoutId = window.setTimeout(refreshExpiredTurn, Math.max(0, deadline - Date.now()));

        return () => {
            isActive = false;
            window.clearTimeout(timeoutId);
        };
    }, [game?.id, game?.status, game?.turn_started_at, myPlayerIndex, playerToken]);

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
            const response = await action();
            const { game: updatedGame } = response;
            setGame(updatedGame);
            if (response.turn_expired) {
                showAnnouncement('loss');
                setError('Se agotó el tiempo del turno; pasó al siguiente jugador.');
                return;
            }
            if (updatedGame.status === 'finished') {
                showAnnouncement('win');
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
                postJson(`/games/${game.id}/roll`, {}, playerToken, myPlayerIndex),
                new Promise((resolve) => window.setTimeout(resolve, 750)),
            ]);
            setGame(updatedGame.game);

            if (updatedGame.turn_expired) {
                showAnnouncement('loss');
                setError('Se agotó el tiempo del turno; pasó al siguiente jugador.');
            } else if (updatedGame.game.status === 'finished') {
                showAnnouncement('win');
            } else if (updatedGame.game.current_player_index !== previousPlayerIndex) {
                showAnnouncement('loss');
            } else {
                showAnnouncement('continue');
            }
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsRolling(false);
            setLoading(false);
        }
    }

    function showAnnouncement(type) {
        const messages = {
            win: WIN_MESSAGES,
            loss: LOSS_MESSAGES,
            continue: CONTINUE_MESSAGES,
        }[type];
        const message = randomMessage(messages);

        setAnnouncementId((currentId) => currentId + 1);
        setAnnouncement({
            id: announcementId + 1,
            type,
            message,
        });
    }

    function startGame(event) {
        event.preventDefault();
        setLoading(true);
        setError('');

        postJson('/games', {
            target_score: Number(targetScore),
            bet_per_player: Number(betPerPlayer),
            creator_name: creatorName.trim(),
            max_players: Number(maxPlayers),
        }).then((response) => {
            setGame(response.game);
            setPlayerToken(response.player_token);
            setMyPlayerIndex(response.player_index);
            window.sessionStorage.setItem(PLAYER_SESSION_KEY, JSON.stringify({
                gameId: response.game.id,
                playerToken: response.player_token,
                playerIndex: response.player_index,
            }));
            window.history.replaceState({}, '', `?room=${response.game.join_code}`);
        }).catch((requestError) => {
            setError(requestError.message);
        }).finally(() => {
            setLoading(false);
        });
    }

    function joinGame(event) {
        event.preventDefault();
        setLoading(true);
        setError('');

        postJson('/games/join', {
            join_code: joinCode,
            name: joinName,
        }).then((response) => {
            setGame(response.game);
            setPlayerToken(response.player_token);
            setMyPlayerIndex(response.player_index);
            window.sessionStorage.setItem(PLAYER_SESSION_KEY, JSON.stringify({
                gameId: response.game.id,
                playerToken: response.player_token,
                playerIndex: response.player_index,
            }));
            window.history.replaceState({}, '', `?room=${response.game.join_code}`);
        }).catch((requestError) => {
            setError(requestError.message);
        }).finally(() => {
            setLoading(false);
        });
    }

    async function copyInviteLink() {
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/?join=${game.join_code}`);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            setError('No se pudo copiar el enlace. Comparte el código de sala manualmente.');
        }
    }

    function resetGame() {
        setGame(null);
        setPlayerToken(null);
        setMyPlayerIndex(null);
        setError('');
        setAnnouncement(null);
        setPlayers(['', '']);
        setTargetScore(100);
        setBetPerPlayer('');
        window.sessionStorage.removeItem(PLAYER_SESSION_KEY);
        window.history.replaceState({}, '', window.location.pathname);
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

                    <form className="mt-8 space-y-6" onSubmit={joinMode ? joinGame : startGame}>
                        {joinMode ? (
                            <>
                                <label className="block">
                                    <span className="mb-2 block text-sm font-semibold text-slate-300">Código de sala</span>
                                    <input
                                        type="text"
                                        required
                                        maxLength="8"
                                        value={joinCode}
                                        onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                                        placeholder="Ej. A1B2C3D4"
                                        className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 uppercase outline-none transition placeholder:text-slate-500 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                                    />
                                </label>
                                <label className="block">
                                    <span className="mb-2 block text-sm font-semibold text-slate-300">Tu nombre en la sala</span>
                                    <input
                                        type="text"
                                        required
                                        maxLength="80"
                                        value={joinName}
                                        onChange={(event) => setJoinName(event.target.value)}
                                        placeholder="Elige tu nombre"
                                        className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 outline-none transition placeholder:text-slate-500 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                                    />
                                </label>
                                <p className="text-sm text-slate-400">Elige el nombre con el que aparecerás en la partida.</p>
                                {error && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</p>}
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full rounded-xl bg-amber-400 px-5 py-3.5 font-black text-slate-950 transition hover:bg-amber-300 disabled:cursor-wait disabled:opacity-60"
                                >
                                    {loading ? 'Uniéndote...' : 'Unirme a la sala'}
                                </button>
                            </>
                        ) : (
                            <>
                                <p className="text-sm text-slate-400">El primer jugador eres tú. Comparte el código para que los demás entren desde sus computadores.</p>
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

                                <label className="block">
                                    <span className="mb-2 block text-sm font-semibold text-slate-300">Tu nombre</span>
                                    <input
                                        type="text"
                                        required
                                        maxLength="80"
                                        value={creatorName}
                                        onChange={(event) => setCreatorName(event.target.value)}
                                        placeholder="Ej. Henry"
                                        className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 outline-none transition placeholder:text-slate-500 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                                    />
                                </label>

                                <label className="block">
                                    <span className="mb-2 block text-sm font-semibold text-slate-300">Número de jugadores</span>
                                    <select
                                        value={maxPlayers}
                                        onChange={(event) => setMaxPlayers(Number(event.target.value))}
                                        className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                                    >
                                        {Array.from({ length: 9 }, (_, index) => index + 2).map((count) => (
                                            <option key={count} value={count}>{count} jugadores</option>
                                        ))}
                                    </select>
                                </label>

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
                                    {loading ? 'Creando sala...' : 'Crear sala e invitar'}
                                </button>
                            </>
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                setJoinMode((current) => !current);
                                setError('');
                            }}
                            className="w-full rounded-xl border border-slate-600 px-5 py-3 font-bold transition hover:border-amber-400 hover:text-amber-300"
                        >
                            {joinMode ? 'Crear una sala nueva' : 'Unirme a una sala'}
                        </button>
                    </form>
                </section>
                <GameFooter />
            </main>
        );
    }

    if (game.status === 'waiting') {
        return (
            <main className="game-screen flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10 text-slate-100">
                <section className="mx-auto w-full max-w-xl rounded-3xl border border-white/15 bg-slate-950/85 p-6 shadow-2xl backdrop-blur-md sm:p-10">
                    <p className="text-sm font-bold uppercase tracking-[0.3em] text-amber-400">Sala de espera</p>
                    <h1 className="mt-2 text-4xl font-black tracking-tight">El Ambicioso</h1>
                    <p className="mt-3 text-slate-300">Comparte el enlace o el código. Cada jugador elige su propio nombre al unirse.</p>

                    <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-5 py-4">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-amber-100/70">Código de sala</p>
                            <p className="mt-1 text-3xl font-black tracking-[0.2em] text-amber-300">{game.join_code}</p>
                        </div>
                        <button
                            type="button"
                            onClick={copyInviteLink}
                            className="rounded-xl bg-amber-400 px-4 py-3 text-sm font-black text-slate-950 transition hover:bg-amber-300"
                        >
                            {copied ? 'Enlace copiado' : 'Copiar invitación'}
                        </button>
                    </div>

                    <div className="mt-7 space-y-3">
                        <h2 className="font-bold">Jugadores ({joinedPlayerCount}/{game.players.length})</h2>
                        {game.players.map((player, index) => (
                            <div key={`${player.name}-${index}`} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-4 py-3">
                                <span className="font-semibold">{player.name ?? `Jugador ${index + 1}`}{index === myPlayerIndex ? ' (tú)' : ''}</span>
                                <span className={`text-sm ${player.joined ? 'text-emerald-300' : 'text-slate-400'}`}>
                                    {player.joined ? 'Unido' : 'Espacio libre'}
                                </span>
                            </div>
                        ))}
                    </div>

                    <p className="mt-5 text-sm text-slate-400">
                        Se inicia automáticamente cuando se ocupen todos los cupos. Con dos o más jugadores unidos, el creador puede iniciarla antes.
                    </p>
                    {myPlayerIndex === 0 ? (
                        <div className="mt-5 grid gap-3 sm:grid-cols-2">
                            <button
                                type="button"
                                onClick={() => runAction(() => postJson(
                                    `/games/${game.id}/players`,
                                    {},
                                    playerToken,
                                    myPlayerIndex
                                ))}
                                disabled={loading || game.players.length >= 10}
                                className="rounded-xl border border-amber-400/50 px-4 py-3 font-bold text-amber-200 transition hover:border-amber-300 hover:bg-amber-400/10 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Añadir jugador
                            </button>
                            <button
                                type="button"
                                onClick={() => runAction(() => postJson(
                                    `/games/${game.id}/start`,
                                    {},
                                    playerToken,
                                    myPlayerIndex
                                ))}
                                disabled={loading || joinedPlayerCount < 2}
                                className="rounded-xl bg-amber-400 px-4 py-3 font-black text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Iniciar partida
                            </button>
                        </div>
                    ) : (
                        <p className="mt-5 text-sm text-slate-400">Esperando a que el creador añada jugadores o inicie la partida.</p>
                    )}
                    <GameChat
                        gameId={game.id}
                        playerToken={playerToken}
                        playerIndex={myPlayerIndex}
                        onGameUpdate={setGame}
                    />
                    {error && <p role="alert" className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</p>}
                </section>
                <GameFooter />
            </main>
        );
    }

    return (
        <main className="game-screen flex min-h-screen flex-col px-4 py-8 text-slate-100 sm:py-12">
            {hasWinner && <VictoryEffects />}
            <section className="mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(0,2fr)]">
                <div className="order-2 min-w-0 lg:order-1">
                    <GameChat
                        gameId={game.id}
                        playerToken={playerToken}
                        playerIndex={myPlayerIndex}
                        onGameUpdate={setGame}
                        className="lg:sticky lg:top-6 lg:mt-0"
                    />
                    {announcement && (
                        <section
                            key={announcement.id}
                            role="status"
                            className={`game-announcement mt-6 rounded-3xl border p-6 text-center shadow-2xl backdrop-blur-md sm:p-8 ${announcement.type === 'win' ? 'border-amber-300/50 bg-amber-400/15' : announcement.type === 'continue' ? 'border-emerald-300/40 bg-emerald-950/85' : 'border-rose-300/40 bg-slate-950/85'}`}
                        >
                            <p className={`text-xs font-black uppercase tracking-[0.3em] sm:text-sm ${announcement.type === 'win' ? 'text-amber-200' : announcement.type === 'continue' ? 'text-emerald-200' : 'text-rose-200'}`}>
                                {announcement.type === 'win' ? '¡Celebración!' : announcement.type === 'continue' ? '¡Sigues en turno!' : '¡Turno perdido!'}
                            </p>
                            <h2 className={`mt-3 text-2xl font-black leading-tight sm:text-4xl ${announcement.type === 'win' ? 'text-amber-100' : announcement.type === 'continue' ? 'text-emerald-100' : 'text-white'}`}>
                                {announcement.message}
                            </h2>
                        </section>
                    )}
                </div>

                <div className="order-1 min-w-0 lg:order-2">
                    <header className="flex flex-wrap items-end justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <img
                                src="/images/ambicioso-logo.png"
                                alt="Logo de El Ambicioso"
                                className="h-14 w-14 shrink-0 object-contain"
                            />
                            <div>
                                <p className="text-sm font-bold uppercase tracking-[0.3em] text-amber-400">Sala {game.join_code}</p>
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
                        {!hasWinner && (
                            <div className={`rounded-2xl border px-5 py-3 text-right ${turnSecondsRemaining <= 5 ? 'border-rose-400/40 bg-rose-500/10' : 'border-slate-800 bg-slate-900'}`}>
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Tiempo de turno</p>
                                <p className={`text-xl font-black ${turnSecondsRemaining <= 5 ? 'text-rose-300' : 'text-amber-400'}`}>
                                    {turnSecondsRemaining} s
                                </p>
                            </div>
                        )}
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
                            <p className="mt-1 text-sm text-slate-400">
                                {isMyTurn ? 'Es tu turno.' : `Esperando el turno de ${currentPlayer?.name}.`}
                            </p>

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
                                    disabled={loading || hasWinner || !isMyTurn}
                                    className="rounded-xl bg-amber-400 px-4 py-3 font-black text-slate-950 transition hover:bg-amber-300 disabled:cursor-wait disabled:opacity-50"
                                >
                                    {isRolling ? 'Tirando...' : loading ? 'Cargando...' : 'Tirar dado'}
                                </button>
                                <button
                                    onClick={() => runAction(() => postJson(`/games/${game.id}/hold`, {}, playerToken, myPlayerIndex))}
                                    disabled={loading || game.turn_accumulated === 0 || hasWinner || !isMyTurn}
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

                </div>
            </section>
            <GameFooter />
        </main>
    );
}
