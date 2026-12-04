#!/usr/bin/env bash
set -euo pipefail

PORT="${1:-8080}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

LOCAL_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
echo "=================================================="
echo "  記憶翻翻樂伺服器啟動中 (Port: ${PORT})"
echo "  本機網址：http://localhost:${PORT}"
if [ -n "${LOCAL_IP}" ]; then
  echo "  區網網址：http://${LOCAL_IP}:${PORT}  (給 Chromebook / iPhone 連)"
fi
echo "=================================================="

exec python3 -m http.server "${PORT}" --bind 0.0.0.0
