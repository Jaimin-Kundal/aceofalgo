#!/usr/bin/env bash
# Creates the match computer on Google Cloud. THE MACHINE COSTS MONEY until you stop or delete it.
#   gcloud auth login
#   PROJECT=my-project ./deploy/gcp/create.sh
# It makes one Ubuntu machine in its own network. Nothing on the internet can open a connection to
# it; you reach it through Google's sign-in (IAP). It holds no Google credentials, so a bot that
# escaped its sandbox could not touch the rest of your project.
#
# Settings: PROJECT, NAME, ZONE, MACHINE, BRANCH, REPO, and YES=1 to skip the question.
# Safe to run again: it keeps what is already there.
set -euo pipefail
cd "$(dirname "$0")"
. ./settings.sh
# The bots' time limit is real time, so do not pick a shared-core machine (e2-micro, -small, -medium).
MACHINE="${MACHINE:-e2-standard-2}"
BRANCH="${BRANCH:-main}"
REPO="${REPO:-https://github.com/Jaimin-Kundal/aceofalgo.git}"

if g compute instances describe "$NAME" --zone "$ZONE" >/dev/null 2>&1; then
  echo "$NAME already exists in $ZONE. Nothing to do."; exit 0
fi
echo "Project $PROJECT: create $NAME ($MACHINE, 20 GB disk, $ZONE) running $BRANCH of $REPO."
confirm "It bills by the second until you stop it. Create it?"

g services enable compute.googleapis.com iap.googleapis.com
g compute networks describe "$NET" >/dev/null 2>&1 || g compute networks create "$NET" --subnet-mode=custom
g compute networks subnets describe "$NET" --region "$REGION" >/dev/null 2>&1 ||
  g compute networks subnets create "$NET" --network "$NET" --region "$REGION" --range 10.20.0.0/28
# 35.235.240.0/20 is Google's sign-in proxy. Everything else coming in is blocked by default.
g compute firewall-rules describe "$NET-ssh" >/dev/null 2>&1 ||
  g compute firewall-rules create "$NET-ssh" --network "$NET" --direction INGRESS --allow tcp:22 --source-ranges 35.235.240.0/20

g compute instances create "$NAME" --zone "$ZONE" --machine-type "$MACHINE" \
  --image-family ubuntu-2404-lts-amd64 --image-project ubuntu-os-cloud \
  --boot-disk-size 20GB --boot-disk-type pd-balanced \
  --network "$NET" --subnet "$NET" \
  --no-service-account --no-scopes \
  --shielded-secure-boot --shielded-vtpm --shielded-integrity-monitoring \
  --metadata "enable-oslogin=TRUE,league-repo=$REPO,league-branch=$BRANCH" \
  --metadata-from-file startup-script=startup.sh

at="--zone $ZONE --project $PROJECT"
cat <<MSG

Created. It installs itself in a few minutes. Then:
  gcloud compute ssh $NAME $at --tunnel-through-iap
  sudo journalctl -u google-startup-scripts -f     # wait for "Almost done"
  sudo nano /etc/aceofalgo.env                     # SITE_URL and WORKER_TOKEN, as on the website
  sudo systemctl start aceofalgo-worker
  journalctl -fu aceofalgo-worker                  # "asking https://... for work"

Between events (only the disk still costs):  gcloud compute instances stop $NAME $at
When the league is over:                     PROJECT=$PROJECT ZONE=$ZONE NAME=$NAME ./deploy/gcp/delete.sh
MSG
