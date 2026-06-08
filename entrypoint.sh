#!/bin/sh
set -e

# Ensure the data directory exists (volume may mount as root-owned)
mkdir -p /data

echo "→ Running Prisma db push..."
node node_modules/prisma/build/index.js db push --skip-generate

echo "→ Starting FitTrack..."
exec node server.js
