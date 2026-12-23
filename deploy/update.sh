#!/usr/bin/env bash
# Brings the match computer to the newest version. Run it after updating the website:
#   sudo /opt/aceofalgo/deploy/update.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run it with sudo."; exit 1; }
cd "$(dirname "$(readlink -f "$0")")/.."
git pull --ff-only
exec deploy/setup.sh
