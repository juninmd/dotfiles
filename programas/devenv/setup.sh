#!/usr/bin/env bash
set -e
c="\033[1;36m"
r="\033[0m"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$ROOT_DIR/programas/common/cargo_helper.sh" 2>/dev/null || true
printf "%b\n" "${c}Installing devenv...${r}"

if command -v nix > /dev/null 2>&1; then
  nix profile install --accept-flake-config github:cachix/devenv/latest
else
  curl -fsS https://devenv.sh/install.sh | bash
fi