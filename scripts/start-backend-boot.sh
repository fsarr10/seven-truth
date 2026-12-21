#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/home/falilou/Bureau/seven-truth"
cd "$APP_DIR"

if [ -f "$APP_DIR/.env.local" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$APP_DIR/.env.local"
  set +a
fi

export PATH="/home/falilou/.local/bin:/home/falilou/.nvm/versions/node/v24.22.1/bin:$PATH"
export NODE_ENV=production
export PORT=3000

exec pnpm start
