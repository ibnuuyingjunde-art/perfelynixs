#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# perfelyniX's + Hermes Agent Dual-VPS Setup Script
# Run inside each InstaBox VPS SSH session:
#   Node 1: ssh -p 2222 ibssh_hzzjmiywyj7rljemyfslk36e3m@ssh.instabox.sh
#   Node 2: ssh -p 2222 ibssh_y4nxopfjfpyurzfxdezwmjpaqm@ssh.instabox.sh
# ==============================================================================

APP_DIR="${PERFELYNIX_APP_DIR:-$HOME/perfelynix}"
VAULT_DIR="${VPS_DATA_DIR:-$HOME/.perfelynix-vault}"
NODE_LABEL="${VPS_NODE_NAME:-$(hostname)}"

echo "[1/6] Preparing directories ($APP_DIR & $VAULT_DIR)..."
mkdir -p "$APP_DIR" "$VAULT_DIR" "$HOME/.hermes/skills" "$HOME/.perfelynix-logs"

if ! command -v node >/dev/null 2>&1; then
  echo "[2/6] Installing Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - || true
  sudo apt-get install -y nodejs git curl jq || true
fi

echo "[3/6] Installing NousResearch Hermes Agent..."
if ! command -v hermes >/dev/null 2>&1; then
  curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash || true
  export PATH="$HOME/.local/bin:$HOME/.hermes/bin:$PATH"
fi

# Prompt or read Dahl & Bridge keys safely without storing secrets in repo
if [[ -z "${DAHL_API_KEY:-}" ]]; then
  read -rsp "Enter DAHL_API_KEY (kept local in ~/.hermes/.env & $APP_DIR/.env): " DAHL_API_KEY
  echo ""
fi

if [[ -z "${HERMES_BRIDGE_SECRET:-}" ]]; then
  HERMES_BRIDGE_SECRET="$(openssl rand -hex 24 2>/dev/null || head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  echo "Generated HERMES_BRIDGE_SECRET (save this in Settings > Secrets): $HERMES_BRIDGE_SECRET"
fi

echo "[4/6] Configuring Hermes Agent for Dahl zai-org/GLM-5.3-Flash + Fallbacks..."
cat > "$HOME/.hermes/.env" <<EOF
OPENAI_BASE_URL=https://inference.dahl.global/v1
OPENAI_API_KEY=${DAHL_API_KEY}
HERMES_MODEL=zai-org/GLM-5.3-Flash
HERMES_FALLBACK_MODELS=deepseek-ai/DeepSeek-V4-Flash-0731,MiniMaxAI/MiniMax-M2.7
EOF
chmod 600 "$HOME/.hermes/.env"

cat > "$APP_DIR/.env" <<EOF
PORT=3000
DAHL_BASE_URL=https://inference.dahl.global/v1
DAHL_API_KEY=${DAHL_API_KEY}
DAHL_PRIMARY_MODEL=zai-org/GLM-5.3-Flash
DAHL_TIMEOUT_MS=95000
MEGASEEK_BASE_URL=https://api.megaseek.dev/v1
MEGASEEK_API_KEY=${MEGASEEK_API_KEY:-}
MEGASEEK_MODEL=deepseek-v4.1-flash
VPS_DATA_DIR=${VAULT_DIR}
VPS_NODE_NAME=${NODE_LABEL}
HERMES_BRIDGE_PORT=3100
HERMES_BRIDGE_SECRET=${HERMES_BRIDGE_SECRET}
PERFELYNIX_APP_DIR=${APP_DIR}
EOF
chmod 600 "$APP_DIR/.env"

echo "[5/6] Installing & building perfelyniX's if package.json exists..."
if [[ -f "$APP_DIR/package.json" ]]; then
  cd "$APP_DIR"
  npm install
  npm run build
fi

echo "[6/6] Starting always-on daemons (Hermes Gateway + Hermes Bridge :3100 + App :3000)..."
start_keepalive() {
  local name="$1"
  local cmd="$2"
  local logfile="$HOME/.perfelynix-logs/${name}.log"
  local pidfile="$HOME/.perfelynix-logs/${name}.pid"

  if [[ -f "$pidfile" ]] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
    kill "$(cat "$pidfile")" || true
    sleep 1
  fi

  nohup bash -c "set -a; [ -f '$APP_DIR/.env' ] && source '$APP_DIR/.env'; set +a; while true; do $cmd >> '$logfile' 2>&1; sleep 3; done" >/dev/null 2>&1 &
  echo $! > "$pidfile"
  echo "  -> Started keepalive '$name' (PID $(cat "$pidfile"), log $logfile)"
}

echo "[5.5/6] Installing mocasus/unprompted skill on VPS..."
npx --yes skills add mocasus/unprompted || npx --yes github:mocasus/unprompted || true

if command -v hermes >/dev/null 2>&1; then
  hermes gateway install || true
  hermes skills install mocasus/unprompted || true
  start_keepalive "hermes-gateway" "hermes gateway start"
fi

if [[ -f "$APP_DIR/deploy/hermes-bridge.mjs" ]]; then
  start_keepalive "hermes-bridge" "node '$APP_DIR/deploy/hermes-bridge.mjs'"
fi

if [[ -f "$APP_DIR/server.ts" ]]; then
  start_keepalive "perfelynix-web" "NODE_ENV=production npx tsx '$APP_DIR/server.ts'"
fi

echo ""
echo "==================================================================="
echo "Setup complete on node: $NODE_LABEL"
echo "1. Web app running on port 3000 (keepalive)"
echo "2. Hermes bridge running on port 3100 (keepalive)"
echo "3. Publish ports via InstaBox CLI on your laptop:"
echo "     npx instabox@latest port publish <box-id> 3000"
echo "     npx instabox@latest port publish <box-id> 3100"
echo "4. Paste the published bridge HTTPS URLs into AI Studio Settings > Secrets:"
echo "     VPS1_HERMES_URL / VPS2_HERMES_URL + HERMES_BRIDGE_SECRET"
echo "==================================================================="
