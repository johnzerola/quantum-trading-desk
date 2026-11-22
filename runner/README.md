# Motor virtual 24 horas na VPS

Servidor Bun exclusivo para **saldo virtual**. Usa preços públicos reais da Binance, mas não aceita chave de corretora e não contém código para enviar ordens reais.

## Subir com Docker

Na raiz deste repositório, numa VPS Linux com Docker e Docker Compose:

```bash
docker compose -f docker-compose.paper.yml up -d --build
docker compose -f docker-compose.paper.yml logs -f paper-runner
```

O estado fica no volume `paper-data`; `restart: unless-stopped` recria o processo após falha ou reinício da VPS. Faça backup periódico desse volume. O arquivo JSON é o armazenamento inicial; a migração futura para SQL continua descrita em `docs/database-schema.sql`.

## Conectar o site

Exponha a porta 8787 por HTTPS com seu proxy reverso e proteja o serviço com firewall ou autenticação do proxy. Depois configure no front-end:

```bash
VITE_AGENTS_API_URL=https://paper.seu-dominio.com
```

Se o front-end tiver um domínio fixo, defina `APP_ORIGIN=https://seu-app.com` antes de subir para restringir CORS. Não coloque chaves de corretora neste serviço.

## Endpoints

- `GET /health`: estado do motor, automação, último ciclo e erro.
- `GET /account`: patrimônio, saldo livre e resultado virtual.
- `GET /orders`: ordens virtuais e histórico.
- `POST /paper/sync`: recebe `{ operations, strategies, assignments, limits, symbol }`; faz upsert idempotente por ID.
- `POST /paper/automation`: recebe `{ enabled, symbol? }`. Ao ligar, abre uma entrada virtual para cada agente sem posição; ao pausar, bloqueia novas entradas, mas mantém stop, meta e tempo das posições abertas.

## Comportamento

- Ciclo de preços a cada 5 segundos; candles fechados de 1 minuto para novas entradas.
- Uma posição por agente; stop, meta e tempo preservados na entrada.
- Mesmos custos e limites de risco do front-end.
- O estado `automation` é persistido e retoma somente no servidor Docker. O executor da aba continua sem retomar após recarregar.
- Falhas da Binance não fecham posição nem inventam preço; o último erro aparece em `/health` e o ciclo tenta novamente.

Para atualizar:

```bash
docker compose -f docker-compose.paper.yml up -d --build
```

## Instalação automática (Ubuntu)

`sudo DOMAIN=motor.seudominio.com APP_ORIGIN=https://seu-app.lovable.app REPO=<url git> bash runner/install-ubuntu.sh`
