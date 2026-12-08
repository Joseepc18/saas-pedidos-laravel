#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${1:-https://github.com/Joseepc18/saas-pedidos-laravel.git}"
BASE_DOMAIN="${2:-techorders.codework-studio.com}"
CADDY_EMAIL="${3:-admin@codework-studio.com}"
APP_DIR="/opt/saas-pedidos-laravel"

echo "==> 1. Instalando Docker, Docker Compose y Git..."
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl git openssl

if ! command -v docker >/dev/null 2>&1; then
    curl -fsSL https://get.docker.com | sudo sh
fi

sudo usermod -aG docker "$USER" || true
sudo systemctl enable --now docker

echo "==> 2. Configurando 2 GB de swap (estabilidad en builds)..."
if [ ! -f /swapfile ]; then
    sudo fallocate -l 2G /swapfile
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile
    sudo swapon /swapfile
    echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "==> 3. Clonando repositorio en ${APP_DIR}..."
sudo mkdir -p "$APP_DIR"
sudo chown -R "$USER:$USER" "$APP_DIR"

if [ ! -d "${APP_DIR}/.git" ]; then
    git clone "$REPO_URL" "$APP_DIR"
else
    cd "$APP_DIR"
    git fetch origin main
    git reset --hard origin/main
fi

cd "$APP_DIR"

echo "==> 4. Generando .env.prod seguro (si no existe)..."
if [ ! -f .env.prod ]; then
    APP_KEY="base64:$(openssl rand -base64 32)"
    DB_PASSWORD="$(openssl rand -hex 20)"
    cat > .env.prod <<EOF
APP_BASE_DOMAIN=${BASE_DOMAIN}
CADDY_EMAIL=${CADDY_EMAIL}
APP_KEY=${APP_KEY}
DB_DATABASE=saas_pedidos
DB_USERNAME=pedidos
DB_PASSWORD=${DB_PASSWORD}
EOF
    chmod 600 .env.prod
    echo "    Archivo .env.prod creado con APP_KEY y DB_PASSWORD aleatorios."
fi

echo "==> 5. Construyendo y levantando contenedores de producción..."
sudo docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
sudo docker compose --env-file .env.prod -f docker-compose.prod.yml ps

echo ""
echo "Despliegue completado."
echo "Central:       https://${BASE_DOMAIN}"
echo "Tienda Norte:  https://tienda-norte.${BASE_DOMAIN}"
echo "Tienda Sur:    https://tienda-sur.${BASE_DOMAIN}"
