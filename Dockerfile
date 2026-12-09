FROM node:22-alpine AS frontend

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY resources/ ./resources/
COPY public/ ./public/
COPY vite.config.js ./
RUN npm run build

FROM php:8.5-apache AS php-base

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        libcurl4-openssl-dev \
        libonig-dev \
        libsqlite3-dev \
        libxml2-dev \
        libzip-dev \
        supervisor \
    && docker-php-ext-install curl mbstring pdo_sqlite xml zip \
    && a2enmod proxy proxy_http proxy_wstunnel rewrite \
    && rm -rf /var/lib/apt/lists/*

FROM composer:2 AS composer-bin

FROM php-base AS vendor

COPY --from=composer-bin /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

COPY composer.json composer.lock ./
RUN composer install \
    --no-dev \
    --no-interaction \
    --no-progress \
    --no-scripts \
    --optimize-autoloader \
    --prefer-dist

FROM php-base

WORKDIR /var/www/html

ENV APP_ENV=production \
    APP_DEBUG=false \
    APP_URL=http://localhost \
    DB_CONNECTION=sqlite \
    DB_DATABASE=/var/lib/ambicioso/database.sqlite \
    SESSION_DRIVER=file \
    CACHE_STORE=file \
    QUEUE_CONNECTION=sync \
    BROADCAST_CONNECTION=reverb

COPY . .
COPY --from=vendor /var/www/html/vendor ./vendor
COPY --from=frontend /app/public/build ./public/build
COPY docker/apache-reverb.conf /etc/apache2/conf-available/reverb-proxy.conf
COPY docker/supervisord.conf /etc/supervisor/conf.d/ambicioso.conf
COPY docker/entrypoint.sh /usr/local/bin/ambicioso-entrypoint

RUN sed -ri 's!/var/www/html!/var/www/html/public!g' /etc/apache2/sites-available/000-default.conf \
    && printf '\n<Directory /var/www/html/public>\n    AllowOverride All\n    Require all granted\n</Directory>\n' >> /etc/apache2/apache2.conf \
    && a2enconf reverb-proxy \
    && mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache /var/lib/ambicioso \
    && chown -R www-data:www-data storage bootstrap/cache /var/lib/ambicioso \
    && chmod -R ug+rwX storage bootstrap/cache /var/lib/ambicioso \
    && chmod +x /usr/local/bin/ambicioso-entrypoint \
    && php artisan package:discover --ansi

VOLUME ["/var/lib/ambicioso"]

EXPOSE 80

ENTRYPOINT ["/usr/local/bin/ambicioso-entrypoint"]
