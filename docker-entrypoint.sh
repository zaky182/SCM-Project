#!/bin/sh
set -e

echo "Syncing Prisma schema to PostgreSQL..."
./node_modules/.bin/prisma db push --skip-generate

echo "Starting PlantSCM ERP server..."
exec node server.js
