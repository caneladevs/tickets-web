# syntax=docker/dockerfile:1

ARG NODE_VERSION=26
ARG PNPM_VERSION=12.5.1

FROM node:${NODE_VERSION}-alpine AS build
ARG PNPM_VERSION
RUN npm install -g pnpm@${PNPM_VERSION}
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir=/pnpm/store
COPY . .
RUN pnpm build

# Solo sirve archivos estáticos; TLS y el enrutado de /api los hace el Caddy del borde.
FROM caddy:2-alpine AS runtime
# El binario trae cap_net_bind_service y no puede ejecutarse con cap_drop: ALL.
# Escuchamos en 8080, así que se quita y corre sin privilegios.
RUN apk add --no-cache --virtual .setcap libcap \
    && setcap -r /usr/bin/caddy \
    && apk del .setcap \
    && addgroup -S web && adduser -S -D -H -G web web \
    && chown -R web:web /config /data
COPY docker/Caddyfile /etc/caddy/Caddyfile
COPY docker/evento.html /etc/caddy/plantillas/evento.html
COPY --from=build /app/dist/tickets-web/browser /srv
LABEL com.caneladevs.tickets.release="web"
# Dirección interna de la API, para la vista previa de los eventos al compartirlos.
ENV API_URL=http://api:3001
USER web
EXPOSE 8080
