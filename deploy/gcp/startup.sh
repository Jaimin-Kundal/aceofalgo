#!/usr/bin/env bash
# Runs as root whenever the machine starts. Installs the worker the first time; later starts change nothing.
# Update the worker with deploy/update.sh instead.
set -euo pipefail
[ ! -f /etc/systemd/system/aceofalgo-worker.service ] || exit 0
meta() { curl -sf -H "Metadata-Flavor: Google" "http://metadata.google.internal/computeMetadata/v1/instance/attributes/$1"; }
apt-get update -q
apt-get install -y -q git
[ -d /opt/aceofalgo/.git ] || { rm -rf /opt/aceofalgo; git clone -q --branch "$(meta league-branch)" "$(meta league-repo)" /opt/aceofalgo; }
exec /opt/aceofalgo/deploy/setup.sh
