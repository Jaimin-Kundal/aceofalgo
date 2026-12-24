#!/usr/bin/env bash
# Deletes everything create.sh made, so nothing is billed any more. The league's data is not on
# this machine: it is in the website's database. Settings in /etc/aceofalgo.env are lost.
#   PROJECT=my-project ./deploy/gcp/delete.sh
set -euo pipefail
cd "$(dirname "$0")"
. ./settings.sh
confirm "Delete $NAME ($ZONE), its disk and the network \"$NET\" in $PROJECT?"
gone() { "$@" 2>/dev/null || echo "  (not there, or still in use: ${*:3:4})"; }
gone g compute instances delete "$NAME" --zone "$ZONE" --delete-disks=all
gone g compute firewall-rules delete "$NET-ssh"
gone g compute networks subnets delete "$NET" --region "$REGION"
gone g compute networks delete "$NET"
echo "What is left in $PROJECT:"
g compute instances list
g compute disks list
