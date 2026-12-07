#!/bin/sh
set -e

echo "Syncing Prisma schema to PostgreSQL..."
node ./node_modules/prisma/build/index.js db push --skip-generate

echo "Starting PlantSCM ERP server..."
exec node server.js
