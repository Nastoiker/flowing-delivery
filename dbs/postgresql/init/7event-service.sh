psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=owner="$EVENT_SERVICE_DB_USER" --set=pass="$EVENT_SERVICE_DB_PASSWORD" \
  --set=db="$EVENT_SERVICE_DB_NAME" <<'SQL'
CREATE USER :"owner" WITH PASSWORD :'pass';
CREATE DATABASE :"db" OWNER :"owner";
SQL
