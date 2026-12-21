#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/home/falilou/Bureau/seven-truth"
LOG_FILE="$APP_DIR/.cloudflared-tunnel.log"
CLOUDFLARED_BIN="/home/falilou/.local/bin/cloudflared"

# Quick Cloudflare Tunnel exposing the local backend (port 3000) over HTTPS.
# To switch to a custom domain later, add an ingress rule in ~/.cloudflared/config.yml
# and run: cloudflared tunnel run
exec "$CLOUDFLARED_BIN" tunnel --no-autoupdate --url http://127.0.0.1:3000 --logfile "$LOG_FILE"
