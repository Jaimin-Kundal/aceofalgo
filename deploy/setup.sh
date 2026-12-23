#!/usr/bin/env bash
# Sets up the match computer on Ubuntu 24.04 or newer (it needs Python 3.11+).
#   sudo git clone <this repository> /opt/aceofalgo
#   sudo /opt/aceofalgo/deploy/setup.sh
# Safe to run again: it keeps the settings you made.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run it with sudo."; exit 1; }
cd "$(dirname "$(readlink -f "$0")")/.."
DIR=$PWD
case "$DIR" in /home/*|/root/*|*" "*) echo "Put the repository in /opt/aceofalgo: the worker's own user must be able to read it."; exit 1;; esac

apt-get update -q
apt-get install -y -q python3-venv
command -v docker >/dev/null || apt-get install -y -q docker.io
python3 -c 'import sys; sys.exit(sys.version_info < (3, 11))' || { echo "Python 3.11 or newer is needed; Ubuntu 24.04 has it."; exit 1; }
systemctl enable --now docker

id aceofalgo >/dev/null 2>&1 || useradd --system --home-dir /nonexistent --shell /usr/sbin/nologin aceofalgo
usermod -aG docker aceofalgo

if [ ! -f /etc/aceofalgo.env ]; then
  install -m 600 deploy/worker.env.example /etc/aceofalgo.env
fi
[ -d /opt/aceofalgo-venv ] || python3 -m venv /opt/aceofalgo-venv
/opt/aceofalgo-venv/bin/pip install -q "numpy>=1.26"
docker build -q -f docker/Dockerfile -t aceofalgo-sandbox .

sed "s|@DIR@|$DIR|g" deploy/aceofalgo-worker.service > /etc/systemd/system/aceofalgo-worker.service
systemctl daemon-reload
systemctl enable aceofalgo-worker

if grep -q '^WORKER_TOKEN=.\{32,\}' /etc/aceofalgo.env && grep -q '^SITE_URL=https://' /etc/aceofalgo.env; then
  systemctl restart aceofalgo-worker
  echo "The worker is running. Watch it with: journalctl -fu aceofalgo-worker"
else
  echo "Almost done. Fill in SITE_URL and WORKER_TOKEN:  sudo nano /etc/aceofalgo.env"
  echo "Then start it:                                   sudo systemctl start aceofalgo-worker"
fi
