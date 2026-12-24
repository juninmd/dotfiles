#!/usr/bin/env bash
set -euo pipefail
c="\033[1;36m"
r="\033[0m"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$ROOT_DIR/programas/common/cargo_helper.sh" 2>/dev/null || true
printf "%b\n" "${c}Installing ruff...${r}"
if command -v uv > /dev/null 2>&1; then
    uv tool install ruff
else
    pip3 install ruff --break-system-packages
fi