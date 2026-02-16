#!/usr/bin/env sh
set -eu

DB_FILE="${DB_PATH:-/var/data/ihis.db}"
DB_DIR="$(dirname "$DB_FILE")"

mkdir -p "$DB_DIR"

has_seed_data() {
  node -e '
const fs = require("node:fs");
const Database = require("better-sqlite3");
const dbPath = process.env.DB_PATH || "/var/data/ihis.db";

if (!fs.existsSync(dbPath)) {
  process.exit(1);
}

const db = new Database(dbPath, { readonly: true });
const hasUsersTable = db
  .prepare("SELECT name FROM sqlite_master WHERE type = '\''table'\'' AND name = '\''users'\''")
  .get();

if (!hasUsersTable) {
  process.exit(1);
}

const row = db.prepare("SELECT COUNT(*) AS count FROM users").get();
process.exit(row.count > 0 ? 0 : 1);
'
}

if has_seed_data; then
  echo "Existing IHIS data found. Skipping DB seed."
else
  echo "No IHIS data found. Initializing and seeding demo dataset..."
  npm run db:init
  npm run seed:demo:deborah
fi

echo "Starting IHIS API on port ${PORT:-10000}..."
exec npm run start
