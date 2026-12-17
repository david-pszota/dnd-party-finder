#!/bin/sh
set -eu

cd "$(dirname "$0")"
if [ "$#" -gt 1 ]; then
    printf 'Usage: %s [username]\n' "$0" >&2
    exit 1
fi
username=${1:-}
if [ "$#" -eq 0 ]; then
    printf 'Organizer username: ' >&2
    IFS= read -r username
fi
case "$username" in
    ''|*[!a-zA-Z0-9_.-]*)
        printf 'Username must contain only letters, digits, underscores, dots or hyphens.\n' >&2
        exit 1
        ;;
esac
if [ "${#username}" -lt 3 ] || [ "${#username}" -gt 60 ]; then
    printf 'Username must be 3-60 characters long.\n' >&2
    exit 1
fi

exec docker compose -f docker-compose.yaml exec -T tavern \
    pocketbase organizer "$username" --dir=/app/pb_data \
    --hooksDir=/app/pb_hooks --migrationsDir=/app/pb_migrations
