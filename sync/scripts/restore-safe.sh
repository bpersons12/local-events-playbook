#!/bin/bash
# Put saved picks back from a backup. Prints the plan and changes nothing unless --apply is given.
#   scripts/restore-safe.sh [--file X.json] [--names Emery,Drew] [--before 2030-01-05T18:00Z] [--exact] [--local] [--apply]
# Without --file it uses the newest backup. With --apply it switches sync off, backs up again, then restores.
set -euo pipefail
cd "$(dirname "$0")/.."
DIR="${BACKUP_DIR:-$HOME/Documents/picks-backups}"
FILE=""; WHERE="--remote"; APPLY=0; ARGS=()
while [ $# -gt 0 ]; do case "$1" in
  --file) FILE="$2"; shift 2;;
  --names|--before) ARGS+=("$1" "$2"); shift 2;;
  --exact) ARGS+=("$1"); shift;;
  --local) WHERE="--local"; shift;;
  --apply) APPLY=1; shift;;
  *) echo "Unknown option: $1" >&2; exit 1;;
esac; done
if [ -z "$FILE" ]; then
  for f in "$DIR"/picks-*.json; do [ -e "$f" ] && FILE="$f"; done # names sort by time, so the last is the newest
fi
[ -n "$FILE" ] && [ -f "$FILE" ] || { echo "No backup file found. Use --file." >&2; exit 1; }
if [ -n "${WRANGLER_BIN:-}" ]; then W=(node "$WRANGLER_BIN"); else W=(npx wrangler); fi
echo "From: $FILE"
node scripts/picks-data.mjs show --file "$FILE"
echo; node scripts/picks-data.mjs restore --file "$FILE" "$WHERE" ${ARGS[@]+"${ARGS[@]}"}
[ "$APPLY" = 1 ] || exit 0
printf 'Type restore to write this plan: '; read -r A; [ "$A" = restore ] || { echo "Nothing changed."; exit 1; }
"${W[@]}" kv key put ctl:mode off --binding PICKS "$WHERE"
if [ "$WHERE" = --remote ]; then echo "Sync is off. Waiting 2 minutes for that to reach everywhere."; sleep 120; fi
node scripts/picks-data.mjs dump "$WHERE" --dir "$DIR"
node scripts/picks-data.mjs restore --file "$FILE" "$WHERE" ${ARGS[@]+"${ARGS[@]}"} --apply
echo "Done. Sync is still off. Turn it on with:"
echo "  npx wrangler kv key put ctl:mode on --binding PICKS $WHERE"
