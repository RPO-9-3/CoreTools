#!/bin/bash
set -eu
env -u DATABASE_URL dotnet checker/Checker.dll &
checker=$!
node backend/server.js &
web=$!
trap 'kill "$checker" "$web" 2>/dev/null || true' EXIT
trap 'exit 0' TERM INT
wait -n
exit 1
