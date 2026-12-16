FROM node:24-alpine AS web
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY public ./public
RUN npm run build

FROM alpine:3.23 AS pocketbase
ARG PB_VERSION=0.40.6
ARG TARGETARCH
RUN apk add --no-cache ca-certificates curl unzip \
    && case "$TARGETARCH" in amd64|arm64) ;; *) echo "Only linux/amd64 and linux/arm64 are supported"; exit 1 ;; esac \
    && cd /tmp \
    && curl -fsSLO "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" \
    && curl -fsSLO "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/checksums.txt" \
    && grep " pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip$" checksums.txt | sha256sum -c - \
    && unzip "pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" pocketbase -d /out

FROM alpine:3.23
RUN apk add --no-cache ca-certificates tzdata \
    && addgroup -g 10001 tavern && adduser -D -u 10001 -G tavern tavern \
    && mkdir -p /app/pb_data && chown -R tavern:tavern /app
WORKDIR /app
COPY --from=pocketbase /out/pocketbase /usr/local/bin/pocketbase
COPY --chown=10001:10001 --from=web /build/dist ./pb_public
COPY --chown=10001:10001 pb_migrations ./pb_migrations
COPY --chown=10001:10001 pb_hooks ./pb_hooks
USER 10001:10001
VOLUME ["/app/pb_data"]
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s CMD wget -q -O /dev/null http://127.0.0.1:8090/api/health || exit 1
ENTRYPOINT ["pocketbase"]
CMD ["serve", "--http=0.0.0.0:8090", "--automigrate=false", "--dir=/app/pb_data", "--hooksDir=/app/pb_hooks", "--migrationsDir=/app/pb_migrations", "--publicDir=/app/pb_public"]
