FROM postgres:16-bookworm

COPY ./schema.sql /dumps/schema.sql
COPY ./init /docker-entrypoint-initdb.d/
RUN sed -i 's/\r$//' /docker-entrypoint-initdb.d/*.sh && chmod 644 /docker-entrypoint-initdb.d/*.sh
