# syntax=docker/dockerfile:1.7

# ---------------------------------------------------------------------------
# Stage 1 - builder: compila extensiones PHP e instala vendor/ sin dev deps
# ---------------------------------------------------------------------------
FROM php:8.4-fpm-alpine AS builder

RUN apk add --no-cache --virtual .build-deps $PHPIZE_DEPS \
        libpq-dev icu-dev libzip-dev oniguruma-dev \
    && apk add --no-cache git unzip \
    && docker-php-ext-install -j"$(nproc)" pdo_pgsql intl zip bcmath opcache pcntl \
    && pecl install redis \
    && docker-php-ext-enable redis \
    && apk del .build-deps

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

COPY backend/composer.json backend/composer.lock ./
RUN composer install --no-dev --no-interaction --prefer-dist \
        --no-scripts --no-autoloader

COPY backend/ ./
RUN rm -rf public/storage tests \
    && ln -s ../storage/app/public public/storage \
    && composer dump-autoload --no-dev --optimize --classmap-authoritative \
    && mkdir -p storage/app/public storage/app/private storage/framework/cache/data \
        storage/framework/sessions storage/framework/views storage/logs bootstrap/cache

# ---------------------------------------------------------------------------
# Stage 2 - app: runtime minimalista (php-fpm, sin composer, git ni compiladores)
# ---------------------------------------------------------------------------
FROM php:8.4-fpm-alpine AS app

RUN apk add --no-cache libpq icu-libs libzip fcgi \
    && addgroup -g 10001 -S appuser \
    && adduser -u 10001 -S -G appuser -h /var/www/html -s /sbin/nologin appuser

COPY --from=builder /usr/local/lib/php/extensions /usr/local/lib/php/extensions
COPY --from=builder /usr/local/etc/php/conf.d /usr/local/etc/php/conf.d
COPY docker/app/php.ini /usr/local/etc/php/conf.d/zz-app.ini
COPY docker/app/www.conf /usr/local/etc/php-fpm.d/zz-www.conf
COPY docker/app/entrypoint.sh /usr/local/bin/entrypoint.sh
COPY docker/app/healthcheck.sh /usr/local/bin/healthcheck.sh

WORKDIR /var/www/html

# Solo el codigo ejecutable y vendor/ (propiedad de root, lectura para appuser)
COPY --from=builder /var/www/html ./

# Permisos minimos: escritura unicamente en storage/ y bootstrap/cache/
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh /usr/local/bin/healthcheck.sh \
    && chmod 0555 /usr/local/bin/entrypoint.sh /usr/local/bin/healthcheck.sh \
    && chown -R appuser:appuser storage bootstrap/cache \
    && chmod -R u+rwX,g+rX,o-rwx storage bootstrap/cache

USER appuser

EXPOSE 9000
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["php-fpm", "-F"]

# ---------------------------------------------------------------------------
# Stage 3 - web: nginx sin privilegios que sirve public/ y delega PHP a fpm
# ---------------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:1.27-alpine AS web

COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /var/www/html/public /var/www/html/public

EXPOSE 8080
