#!/usr/bin/env bash
# start.sh — Launch the Worksheet Generator full stack
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
VENV_PYTHON="$PROJECT_DIR/.venv/bin/python"
VENV_UVICORN="$PROJECT_DIR/.venv/bin/uvicorn"
FRONTEND_DIR="$PROJECT_DIR/frontend"

echo "═══ Worksheet Generator ═══"
echo ""

# ── 1. Frontend build (if needed) ──────────────────────────────
if [ ! -d "$FRONTEND_DIR/dist" ]; then
  echo "  Building frontend..."
  cd "$FRONTEND_DIR"
  npm run build
  cd "$PROJECT_DIR"
  echo "  Frontend built."
else
  echo "  Frontend dist found — skipping build."
fi

# ── 2. Start backend ───────────────────────────────────────────
echo ""
echo "  Starting API server at http://127.0.0.1:8000"
echo ""

exec "$VENV_UVICORN" api.main:app --host 127.0.0.1 --port 8000 --reload
