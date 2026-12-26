psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=owner="$CHAT_SERVICE_DB_USER" --set=pass="$CHAT_SERVICE_DB_PASSWORD" \
  --set=db="$CHAT_SERVICE_DB_NAME" <<'SQL'
CREATE USER :"owner" WITH PASSWORD :'pass';
CREATE DATABASE :"db" OWNER :"owner";
SQL
