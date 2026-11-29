#!/usr/bin/env bash
set -euo pipefail

# Production deployment script via SSH to live server

cd "$(dirname "${BASH_SOURCE[0]}")"

if [ -z "${SSH_TARGET:-}" ] && [ -f .env ]; then
  SSH_TARGET=$(grep -E '^SSH_TARGET=' .env | cut -d '=' -f2-)
fi

if [ -z "${SSH_TARGET:-}" ]; then
  echo "Error: SSH_TARGET environment variable not set (e.g. user@host)" >&2
  exit 1
fi

DEFAULT_REMOTE_DIR='public_html'
REMOTE_DIR=${REMOTE_DIR:-$DEFAULT_REMOTE_DIR}

echo "Deploying $(pwd) to $SSH_TARGET:$REMOTE_DIR"

if [ ! -f .nvmrc ]; then
  echo "Error: .nvmrc not found in project root ($(pwd))"
  exit 1
fi

# Backup remote .env (if present)
ssh "$SSH_TARGET" bash << EOF
set -euo pipefail
mkdir -p "$REMOTE_DIR"
if [ -f "$REMOTE_DIR/.env" ]; then
  cp "$REMOTE_DIR/.env" "$REMOTE_DIR/.env.bak"
fi
EOF

# Sync project files to remote
rsync -avz --delete \
  --exclude-from=".gitignore" \
  --exclude=".git/" \
  --exclude="deploy.sh" \
  ./ "$SSH_TARGET:$REMOTE_DIR"

# Restore remote .env backup
ssh "$SSH_TARGET" bash << EOF
set -euo pipefail
if [ -f "$REMOTE_DIR/.env.bak" ]; then
  mv "$REMOTE_DIR/.env.bak" "$REMOTE_DIR/.env"
fi
EOF

# Run remote install/build/start
ssh "$SSH_TARGET" REMOTE_DIR="$REMOTE_DIR" bash -l << 'EOF'

set -euo pipefail
echo ">>> Remote install/build/start output:"

# --- NVM setup ---
export NVM_DIR="$HOME/.nvm"
if [ ! -s "$NVM_DIR/nvm.sh" ]; then
  echo "Installing NVM..."
  curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
fi
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

# --- PM2 isoleerimine ---
export PM2_HOME="$HOME/.pm2"
APP_NAME="$(basename "$HOME")-projectbase"

# --- Projektikaust ---
mkdir -p "$REMOTE_DIR"
cd "$REMOTE_DIR"

# --- Node versioon ---
export NVM_NO_PROGRESS=1
NODE_VERSION="$(cat .nvmrc)"
if ! nvm ls "$NODE_VERSION" >/dev/null 2>&1; then
  nvm install "$NODE_VERSION"
fi
nvm use "$NODE_VERSION"

# --- Sõltuvused ---
npm install --omit=dev

# --- Tapa vana protsess ainult sellest kaustast ---
pkill -f "$REMOTE_DIR/server.js" || true

# --- Käivita ---
if command -v pm2 >/dev/null 2>&1; then
  pm2 delete "$APP_NAME" || true
  pm2 start npm --name "$APP_NAME" -- start
  pm2 save
  sleep 2
  echo "----- PM2 process list -----"
  pm2 ls
  echo "----- PM2 logs (last 20 lines) -----"
  pm2 logs "$APP_NAME" --lines 20 --nostream
else
  nohup npm run start > app.log 2>&1 &
  sleep 2
  pid=$(pgrep -f "$REMOTE_DIR/server.js" | head -n1 2>/dev/null || true)
  if [ -n "$pid" ]; then
    echo "✅ Application started with PID $pid"
  else
    echo "❌ Application failed to start"
  fi
  echo "----- Last 20 lines of app.log -----"
  tail -n 20 app.log || true
fi
EOF

echo "Deployment to $SSH_TARGET:$REMOTE_DIR completed."
