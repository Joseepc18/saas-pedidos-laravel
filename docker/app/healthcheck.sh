#!/bin/sh
# Sonda de salud de la API: consulta /api/health directamente a php-fpm (FastCGI).
# Valida el stack Laravel + conexion a PostgreSQL sin pasar por nginx.
set -eu

out=$(SCRIPT_NAME=/index.php \
      SCRIPT_FILENAME=/var/www/html/public/index.php \
      REQUEST_METHOD=GET \
      REQUEST_URI=/api/health \
      QUERY_STRING= \
      REMOTE_ADDR=127.0.0.1 \
      SERVER_NAME=localhost \
      SERVER_PROTOCOL=HTTP/1.1 \
      HTTP_HOST=localhost \
      HTTP_ACCEPT=application/json \
      cgi-fcgi -bind -connect 127.0.0.1:9000 2>&1) || exit 1

echo "$out" | grep -q '"status":"ok"'
