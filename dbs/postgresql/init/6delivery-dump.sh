psql -v ON_ERROR_STOP=1 --single-transaction --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" --set=owner="$DB_USER" -f - <<'SQL'
SET ROLE :"owner";
\i /dumps/schema.sql
SQL
