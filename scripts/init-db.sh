#!/bin/bash

# Database Initialization Script
# Creates database and user for TokenCross platform

set -e

DB_NAME="${DATABASE_NAME:-token_cross}"
DB_USER="${DATABASE_USER:-tokencross}"
DB_PASSWORD="${DATABASE_PASSWORD:-tokencross_dev_password}"

echo "Creating database: $DB_NAME"
echo "Creating user: $DB_USER"

# Connect to PostgreSQL and create database/user
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
  CREATE USER $DB_USER WITH PASSWORD '$DB_PASSWORD';
  CREATE DATABASE $DB_NAME OWNER $DB_USER;
  GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;
  \\c $DB_NAME
  GRANT ALL ON SCHEMA public TO $DB_USER;
EOSQL

echo "Database initialization complete!"
echo "Database: $DB_NAME"
echo "User: $DB_USER"
echo "Password: $DB_PASSWORD"
