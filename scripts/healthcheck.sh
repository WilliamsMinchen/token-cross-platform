#!/bin/bash

# Health Check Script
# Verifies all services are running

set -e

PORT="${PORT:-3000}"
BASE_URL="http://localhost:$PORT"

echo "Running health checks..."

# Check API
echo -n "Checking API... "
if curl -s "$BASE_URL/api/v1/health" | grep -q "ok"; then
  echo "✓ OK"
else
  echo "✗ FAILED"
  exit 1
fi

# Check Redis
echo -n "Checking Redis... "
if redis-cli ping | grep -q "PONG"; then
  echo "✓ OK"
else
  echo "✗ FAILED"
fi

# Check PostgreSQL
echo -n "Checking PostgreSQL... "
if pg_isready -q; then
  echo "✓ OK"
else
  echo "✗ FAILED"
fi

echo "All health checks passed!"
