#!/bin/sh
set -eu

cd "$(dirname "$0")"

if [ "${1:-}" != --after-pull ]; then
    git pull --ff-only
    # Use the pulled script in case it or the Compose filename changed.
    exec ./update.sh --after-pull
fi

exec docker compose -f docker-compose.yaml up -d --build
