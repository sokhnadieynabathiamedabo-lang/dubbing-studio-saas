#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
BIN_DIR="${HOME}/.local/bin"
mkdir -p "$BIN_DIR"

python -m pip install -r "$ROOT_DIR/backend/requirements.txt"
npm --prefix "$ROOT_DIR/frontend" ci
npm --prefix "$ROOT_DIR/frontend" run build

if ! command -v ffmpeg >/dev/null 2>&1; then
  if command -v apt-get >/dev/null 2>&1 && [ "$(id -u)" -eq 0 ]; then
    apt-get update
    apt-get install -y ffmpeg
  else
    echo "ffmpeg es necesario y no está instalado; instálalo antes de continuar." >&2
    exit 1
  fi
fi

CLOUDFLARED="$(command -v cloudflared || true)"
if [ -z "$CLOUDFLARED" ]; then
  case "$(uname -m)" in
    x86_64|amd64) CLOUDFLARED_ARCH="amd64" ;;
    aarch64|arm64) CLOUDFLARED_ARCH="arm64" ;;
    *)
      echo "Arquitectura no compatible con cloudflared: $(uname -m)" >&2
      exit 1
      ;;
  esac
  CLOUDFLARED="$BIN_DIR/cloudflared"
  curl -fsSL \
    "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${CLOUDFLARED_ARCH}" \
    -o "$CLOUDFLARED"
  chmod +x "$CLOUDFLARED"
fi

API_PID=""
TUNNEL_PID=""
cleanup() {
  if [ -n "$TUNNEL_PID" ]; then
    kill "$TUNNEL_PID" 2>/dev/null || true
    wait "$TUNNEL_PID" 2>/dev/null || true
  fi
  if [ -n "$API_PID" ]; then
    kill "$API_PID" 2>/dev/null || true
    wait "$API_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

(cd "$ROOT_DIR/backend" && uvicorn api:app --host 0.0.0.0 --port 8000) &
API_PID=$!

for _ in $(seq 1 60); do
  if curl -fsS http://localhost:8000/docs >/dev/null; then
    break
  fi
  if ! kill -0 "$API_PID" 2>/dev/null; then
    echo "uvicorn terminó antes de iniciar." >&2
    exit 1
  fi
  sleep 2
done
if ! curl -fsS http://localhost:8000/docs >/dev/null; then
  echo "uvicorn no respondió en el puerto 8000." >&2
  exit 1
fi

"$CLOUDFLARED" tunnel --protocol http2 --url http://localhost:8000 &
TUNNEL_PID=$!
set +e
wait -n "$API_PID" "$TUNNEL_PID"
STATUS=$?
set -e
exit "$STATUS"
