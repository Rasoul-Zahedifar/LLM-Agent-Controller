#!/bin/bash

set -e  # Exit immediately on any error

APP_DIR="/root/application/LLM-Agent-Controller"
FRONTEND_DIR="$APP_DIR/frontend"
BACKEND_DIR="$APP_DIR/backend"
VENV="$APP_DIR/venv/bin/activate"
SERVICE="delta4u"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log()   { echo -e "${GREEN}[✔] $1${NC}"; }
warn()  { echo -e "${YELLOW}[!] $1${NC}"; }
error() { echo -e "${RED}[✘] $1${NC}"; exit 1; }

echo ""
echo "======================================="
echo "       Delta4U Deploy Script"
echo "======================================="
echo ""

# Parse arguments: --front, --back, or both (default)
DEPLOY_FRONT=false
DEPLOY_BACK=false

if [ "$#" -eq 0 ]; then
    DEPLOY_FRONT=true
    DEPLOY_BACK=true
else
    for arg in "$@"; do
        case $arg in
            --front) DEPLOY_FRONT=true ;;
            --back)  DEPLOY_BACK=true ;;
            *) error "Unknown argument: $arg. Use --front, --back, or no args for both." ;;
        esac
    done
fi

# ─── Git Pull ────────────────────────────────────────────────────────────────
log "Pulling latest code from git..."
cd "$APP_DIR"
git pull || error "Git pull failed. Check your credentials or network."

# ─── Backend ─────────────────────────────────────────────────────────────────
if [ "$DEPLOY_BACK" = true ]; then
    echo ""
    warn "Updating backend..."

    source "$VENV"
    cd "$BACKEND_DIR"
    pip install -r requirements.txt -q
    log "Backend dependencies installed."

    sudo systemctl restart "$SERVICE"
    sleep 2

    if sudo systemctl is-active --quiet "$SERVICE"; then
        log "Backend service restarted successfully."
    else
        error "Backend service failed to start. Run: sudo systemctl status $SERVICE"
    fi
fi

# ─── Frontend ─────────────────────────────────────────────────────────────────
if [ "$DEPLOY_FRONT" = true ]; then
    echo ""
    warn "Rebuilding frontend..."

    cd "$FRONTEND_DIR"
    npm install -q
    NODE_OPTIONS="--max-old-space-size=1536" npm run build || error "Frontend build failed."
    log "Frontend built successfully."

    sudo systemctl reload nginx
    log "Nginx reloaded."
fi

# ─── Done ────────────────────────────────────────────────────────────────────
echo ""
echo "======================================="
log "Deploy complete! https://delta4u.ai"
echo "======================================="
echo ""
