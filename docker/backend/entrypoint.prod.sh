#!/bin/sh
set -e

cd /var/www/html

php artisan storage:link --force --no-interaction || true
php artisan config:clear --no-interaction
php artisan route:clear --no-interaction
php artisan migrate --seed --force --no-interaction
php artisan config:cache --no-interaction
php artisan route:cache --no-interaction

exec "$@"
