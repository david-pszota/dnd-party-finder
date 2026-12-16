#!/bin/sh
set -eu

cd "$(dirname "$0")"
git pull --ff-only
docker compose -f docker-compose.yaml up -d --build
