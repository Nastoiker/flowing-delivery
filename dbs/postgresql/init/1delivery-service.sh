# The official image creates POSTGRES_DB before sourcing these scripts.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=owner="$DB_USER" --set=pass="$POSTGRES_PASSWORD" --set=db="$POSTGRES_DB" <<'SQL'
CREATE USER :"owner" WITH PASSWORD :'pass';
GRANT CONNECT ON DATABASE :"db" TO :"owner";
GRANT CREATE, USAGE ON SCHEMA public TO :"owner";
SQL
