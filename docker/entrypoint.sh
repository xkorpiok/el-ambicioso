#!/bin/sh
set -eu

generate_secret() {
    php -r 'echo bin2hex(random_bytes(32));'
}

if [ -z "${APP_KEY:-}" ]; then
    if [ ! -s /var/lib/ambicioso/app.key ]; then
        (umask 077; php artisan key:generate --show --no-ansi > /var/lib/ambicioso/app.key)
    fi

    APP_KEY="$(cat /var/lib/ambicioso/app.key)"
    export APP_KEY
fi

if [ -z "${REVERB_APP_KEY:-}" ]; then
    if [ ! -s /var/lib/ambicioso/reverb-app-key ]; then
        (umask 077; generate_secret > /var/lib/ambicioso/reverb-app-key)
    fi

    REVERB_APP_KEY="$(cat /var/lib/ambicioso/reverb-app-key)"
fi

if [ -z "${REVERB_APP_SECRET:-}" ]; then
    if [ ! -s /var/lib/ambicioso/reverb-app-secret ]; then
        (umask 077; generate_secret > /var/lib/ambicioso/reverb-app-secret)
    fi

    REVERB_APP_SECRET="$(cat /var/lib/ambicioso/reverb-app-secret)"
fi

export REVERB_APP_ID="${REVERB_APP_ID:-ambicioso}"
export REVERB_APP_KEY
export REVERB_APP_SECRET
export BROADCAST_CONNECTION="${BROADCAST_CONNECTION:-reverb}"
export REVERB_HOST="${REVERB_HOST:-127.0.0.1}"
export REVERB_PORT="${REVERB_PORT:-8080}"
export REVERB_SCHEME="${REVERB_SCHEME:-http}"
export REVERB_SERVER_HOST="${REVERB_SERVER_HOST:-0.0.0.0}"
export REVERB_SERVER_PORT="${REVERB_SERVER_PORT:-8080}"

mkdir -p "$(dirname "$DB_DATABASE")"
touch "$DB_DATABASE"
chown www-data:www-data "$DB_DATABASE"
php artisan package:discover --ansi
chown -R www-data:www-data bootstrap/cache
chmod -R ug+rwX bootstrap/cache
php artisan migrate --force

exec supervisord -n -c /etc/supervisor/supervisord.conf
