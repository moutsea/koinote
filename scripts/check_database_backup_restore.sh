#!/bin/sh
# Run against the CI/test PostgreSQL instance. Only the upload destination is simulated.
set -eu
: "${PGHOST:?test PostgreSQL host required}" "${PGUSER:?test PostgreSQL user required}" "${PGPASSWORD:?test password required}"
work=$(mktemp -d)
export BACKUP_TEST_DIR="$work"
trap 'rm -rf "$work"' EXIT
db="backup_test_${work##*.}"
createdb "$db"
trap 'dropdb "$db"; rm -rf "$work"' EXIT

psql -X -v ON_ERROR_STOP=1 -d "$db" -f backend/migrations/0131_browser_pageviews.sql >/dev/null
psql -X -v ON_ERROR_STOP=1 -d "$db" -c 'CREATE TABLE product_analytics_meta (singleton boolean PRIMARY KEY)' >/dev/null
psql -X -v ON_ERROR_STOP=1 -d "$db" -f backend/migrations/0133_browser_growth_actions.sql >/dev/null
psql -X -v ON_ERROR_STOP=1 -d "$db" <<'SQL'
INSERT INTO browser_pageviews (event_id, received_at, traffic_date, path, landing_path,
    referrer_host, source_group, source_name, first_seen_at, rule_version)
VALUES (gen_random_uuid(), now(), (now() AT TIME ZONE 'Asia/Shanghai')::date, '/', '/',
    '', 'unknown', 'unknown', now(), 1);
INSERT INTO browser_growth_actions (event_id, received_at, action) VALUES (gen_random_uuid(), now(), 'share_copy');
CREATE TABLE backup_control (value text);
INSERT INTO backup_control VALUES ('kept');
SQL

# Use a disposable recovery key and state directory for the production script.
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=backup-test \
  -keyout "$work/key.pem" -out "$work/cert.pem" 2>/dev/null
sed '/^certificate=/d; /^state_dir=/d' deploy/database-backup/backup.sh > "$work/backup.sh"
cat > "$work/curl" <<'MOCK'
#!/bin/sh
set -eu
while [ "$1" != '--upload-file' ]; do shift; done
cp "$2" "$BACKUP_TEST_DIR/archive.cms"
jq -n --arg sha "$(sha256sum "$2" | cut -d' ' -f1)" --argjson size "$(wc -c < "$2")" \
  '{sha256: $sha, size: $size}'
MOCK
chmod +x "$work/curl"
PATH="$work:$PATH" POSTGRES_HOST="$PGHOST" POSTGRES_USER="$PGUSER" POSTGRES_DB="$db" \
  BACKEND_INTERNAL_TOKEN=fixture WORKER_URL=http://backup.invalid BOT_WEBHOOK='' \
  certificate="$work/cert.pem" state_dir="$work/state" sh "$work/backup.sh"
openssl cms -decrypt -binary -inform DER -in "$work/archive.cms" \
  -recip "$work/cert.pem" -inkey "$work/key.pem" -out "$work/backup.dump"

psql -X -v ON_ERROR_STOP=1 -d "$db" -c 'DROP TABLE browser_pageviews, browser_growth_actions, product_analytics_meta, backup_control' >/dev/null
pg_restore --exit-on-error --dbname="$db" "$work/backup.dump"
restored=$(psql -XAt -v ON_ERROR_STOP=1 -d "$db" \
  -c 'SELECT (SELECT count(*) FROM browser_pageviews), (SELECT count(*) FROM browser_growth_actions), (SELECT value FROM backup_control)')
echo "Restored browser event counts and control row: $restored"
test "$restored" = '0|0|kept'
