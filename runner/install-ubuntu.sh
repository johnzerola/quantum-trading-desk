#!/usr/bin/env bash
# Instala o motor virtual 24h (Trade Office) num Ubuntu 22.04/24.04 com Docker + HTTPS (Caddy).
# Uso: sudo DOMAIN=motor.seudominio.com APP_ORIGIN=https://seu-app.lovable.app REPO=https://github.com/voce/seu-repo.git bash install-ubuntu.sh
set -euo pipefail
: "${DOMAIN:?Defina DOMAIN (ex.: motor.seudominio.com) apontando o DNS A para o IP desta VPS}"
: "${REPO:?Defina REPO com a URL git do projeto}"
APP_ORIGIN="${APP_ORIGIN:-*}"
DIR=/opt/trade-office

apt-get update -y
apt-get install -y ca-certificates curl git ufw debian-keyring debian-archive-keyring apt-transport-https gnupg

# Docker oficial
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker

# Código
if [ -d "$DIR/.git" ]; then git -C "$DIR" pull --ff-only; else git clone "$REPO" "$DIR"; fi
cd "$DIR"

# Motor só escuta localmente; o Caddy expõe por HTTPS
sed -i 's#"8787:8787"#"127.0.0.1:8787:8787"#' docker-compose.paper.yml
APP_ORIGIN="$APP_ORIGIN" docker compose -f docker-compose.paper.yml up -d --build

# Caddy (HTTPS automático Let's Encrypt)
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y && apt-get install -y caddy
fi
cat > /etc/caddy/Caddyfile <<CADDY
$DOMAIN {
  reverse_proxy 127.0.0.1:8787
}
CADDY
systemctl reload caddy || systemctl restart caddy

# Firewall
ufw allow OpenSSH; ufw allow 80/tcp; ufw allow 443/tcp; ufw --force enable

sleep 5
curl -fsS "https://$DOMAIN/health" && echo -e "\n\nMotor no ar: https://$DOMAIN" || echo "Confira DNS e 'docker compose -f docker-compose.paper.yml logs paper-runner'"
