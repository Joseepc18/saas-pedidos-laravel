#!/bin/sh
set -eu

cd /var/www/html

if [ -z "${APP_KEY:-}" ]; then
    echo "ERROR: APP_KEY vacio. Copia .env.example a .env y define APP_KEY." >&2
    exit 1
fi

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    echo "[entrypoint] php artisan migrate --force"
    php artisan migrate --force --no-interaction

    if [ "${RUN_SEED:-false}" = "true" ]; then
        echo "[entrypoint] php artisan db:seed --force"
        php artisan db:seed --force --no-interaction
    fi
fi

if [ "${CACHE_FRAMEWORK:-false}" = "true" ]; then
    php artisan config:cache --no-interaction
    php artisan route:cache --no-interaction
    php artisan event:cache --no-interaction
fi

exec "$@"
