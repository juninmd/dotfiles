#!/usr/bin/env bash
set -e
printf "%b\n" "\e[32mInstalling flox...\e[0m"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$ROOT_DIR/programas/common/cargo_helper.sh" 2>/dev/null || true
curl -fsSL https://install.flox.dev/ | sh