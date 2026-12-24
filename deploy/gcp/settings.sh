# Shared by create.sh and delete.sh.
PROJECT="${PROJECT:-$(gcloud config get-value project 2>/dev/null || true)}"
[ -n "$PROJECT" ] || { echo "Say which project: PROJECT=my-project $0"; exit 1; }
NAME="${NAME:-aceofalgo-worker}"
ZONE="${ZONE:-asia-south1-a}"        # Mumbai
REGION="${ZONE%-*}"
NET=aceofalgo

g() { gcloud --project "$PROJECT" --quiet "$@"; }
confirm() {
  [ "${YES:-0}" = 1 ] && return
  read -r -p "$1 [y/N] " answer
  [ "$answer" = y ] || { echo "Nothing was changed."; exit 1; }
}
