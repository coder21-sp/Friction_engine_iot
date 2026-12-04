#!/bin/sh
set -eu

if [ -n "${HFME_PERSISTENT_DB_DIR:-}" ]; then
  if [ "${RAILWAY_VOLUME_MOUNT_PATH:-}" != "$HFME_PERSISTENT_DB_DIR" ]; then
    echo 'The configured HFME SQLite path needs a Railway volume.' >&2
    exit 1
  fi

  database="$HFME_PERSISTENT_DB_DIR/hfme.db"
  if [ ! -f "$database" ]; then
    cp /app/prisma/dev.db "$database.new"
    chown nextjs:nodejs "$database.new"
    mv "$database.new" "$database"
  fi
  chown nextjs:nodejs "$HFME_PERSISTENT_DB_DIR"
  export DATABASE_URL="file:$database"
fi

exec su-exec nextjs:nodejs "$@"
