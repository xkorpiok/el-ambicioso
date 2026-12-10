import { useEffect, useRef, useState } from 'react';
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { getJson, postJson } from '../api';

window.Pusher = Pusher;

export default function GameChat({ gameId, playerToken, playerIndex, onGameUpdate, className = '' }) {
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [error, setError] = useState('');
    const [connectionStatus, setConnectionStatus] = useState('connecting');
    const messagesContainerRef = useRef(null);

    useEffect(() => {
        let isActive = true;
        let isRefreshing = false;
        let isRefreshingMessages = false;
        let isRealtimeActive = false;
        const reverbConfig = window.reverbConfig;
        const echo = new Echo({
            broadcaster: 'reverb',
            key: reverbConfig.key,
            wsHost: import.meta.env.VITE_REVERB_HOST ?? window.location.hostname,
            wsPort: Number(reverbConfig.wsPort),
            wssPort: Number(window.location.port || 443),
            forceTLS: window.location.protocol === 'https:',
            enabledTransports: ['ws', 'wss'],
            authEndpoint: `/api/games/${gameId}/broadcasting/auth`,
            auth: {
                headers: {
                    Authorization: `Bearer ${playerToken}`,
                    'X-Player-Index': String(playerIndex),
                },
            },
        });

        async function refreshGame() {
            if (isRefreshing) {
                return;
            }

            isRefreshing = true;

            try {
                const response = await getJson(`/games/${gameId}`, playerToken, playerIndex);

                if (isActive) {
                    onGameUpdate(response.game);
                }
            } catch (requestError) {
                if (isActive) {
                    setError(requestError.message);
                }
            } finally {
                isRefreshing = false;
            }
        }

        async function refreshMessages() {
            if (isRefreshingMessages) {
                return;
            }

            isRefreshingMessages = true;

            try {
                const response = await getJson(`/games/${gameId}/messages`, playerToken, playerIndex);

                if (isActive) {
                    setMessages(response.messages);
                }
            } catch (requestError) {
                if (isActive) {
                    setError(requestError.message);
                }
            } finally {
                isRefreshingMessages = false;
            }
        }

        const channel = echo.private(`games.${gameId}`);
        channel.subscribed(() => {
            if (isActive) {
                isRealtimeActive = true;
                setConnectionStatus('connected');
                refreshMessages();
            }
        });
        channel.error(() => {
            if (isActive) {
                isRealtimeActive = false;
                setConnectionStatus('reconnecting');
            }
        });
        channel.listen('.game.updated', ({ game }) => {
            if (isActive) {
                onGameUpdate(game);
            }
        });
        channel.listen('.chat.message.sent', ({ message }) => {
            if (isActive) {
                setMessages((currentMessages) => {
                    if (currentMessages.some((currentMessage) => currentMessage.id === message.id)) {
                        return currentMessages;
                    }

                    return [...currentMessages, message].slice(-50);
                });
            }
        });

        const connection = echo.connector.pusher.connection;
        const updateConnectionStatus = ({ current }) => {
            if (isActive) {
                if (current === 'connected') {
                    if (!isRealtimeActive) {
                        setConnectionStatus('connecting');
                    }

                    refreshGame();
                    refreshMessages();
                } else {
                    isRealtimeActive = false;
                    setConnectionStatus(current);
                }
            }
        };
        connection.bind('state_change', updateConnectionStatus);
        setConnectionStatus(connection.state === 'connected' ? 'connecting' : connection.state);

        refreshGame();
        refreshMessages();
        const fallbackInterval = window.setInterval(() => {
            if (!isRealtimeActive) {
                refreshGame();
            }
        }, 2000);
        const fallbackMessageInterval = window.setInterval(() => {
            if (!isRealtimeActive) {
                refreshMessages();
            }
        }, 1000);

        return () => {
            isActive = false;
            window.clearInterval(fallbackInterval);
            window.clearInterval(fallbackMessageInterval);
            connection.unbind('state_change', updateConnectionStatus);
            echo.leave(`games.${gameId}`);
            echo.disconnect();
        };
    }, [gameId, onGameUpdate, playerIndex, playerToken]);

    useEffect(() => {
        const messagesContainer = messagesContainerRef.current;

        if (messagesContainer) {
            messagesContainer.scrollTo({
                top: messagesContainer.scrollHeight,
                behavior: 'smooth',
            });
        }
    }, [messages]);

    async function sendMessage(event) {
        event.preventDefault();
        const message = draft.trim();

        if (!message || isSending) {
            return;
        }

        setIsSending(true);
        setError('');

        try {
            const response = await postJson(
                `/games/${gameId}/messages`,
                { message },
                playerToken,
                playerIndex
            );
            setDraft('');
            setMessages((currentMessages) => {
                if (currentMessages.some((currentMessage) => currentMessage.id === response.message.id)) {
                    return currentMessages;
                }

                return [...currentMessages, response.message].slice(-50);
            });
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsSending(false);
        }
    }

    return (
        <section className={`mt-6 min-w-0 rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-6 ${className}`}>
            <header className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-xl font-black">Chat de la sala</h2>
                <span className={`text-xs font-semibold ${connectionStatus === 'connected' ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {connectionStatus === 'connected' ? 'En tiempo real' : 'Reconectando...'}
                </span>
            </header>

            <div ref={messagesContainerRef} className="max-h-64 space-y-3 overflow-y-auto rounded-2xl bg-slate-950/70 p-4" aria-live="polite">
                {messages.length === 0 ? (
                    <p className="text-sm text-slate-400">Aún no hay mensajes. ¡Saluda a tu sala!</p>
                ) : (
                    messages.map((message) => (
                        <article key={message.id} className="break-words text-sm">
                            <span className="font-bold text-amber-300">{message.player_name}</span>
                            <span className="ml-2 text-slate-200">{message.message}</span>
                        </article>
                    ))
                )}
            </div>

            {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}

            <form className="mt-4 flex gap-2" onSubmit={sendMessage}>
                <input
                    type="text"
                    maxLength="500"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    aria-label="Mensaje para el chat"
                    placeholder="Escribe un mensaje..."
                    className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm outline-none transition placeholder:text-slate-500 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                />
                <button
                    type="submit"
                    disabled={isSending || !draft.trim()}
                    className="rounded-xl bg-amber-400 px-4 py-3 text-sm font-black text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {isSending ? 'Enviando...' : 'Enviar'}
                </button>
            </form>
        </section>
    );
}
