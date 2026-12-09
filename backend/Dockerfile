# GameZoo backend: PocketBase (pinned) + version-controlled migrations and hooks.
# Multi-arch: works on Oracle Cloud Ampere (arm64) and x86_64 VMs.
FROM alpine:3.20

ARG PB_VERSION=0.40.6
ARG TARGETARCH

RUN apk add --no-cache ca-certificates unzip wget tzdata sqlite \
 && wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" -O /tmp/pb.zip \
 && wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/checksums.txt" -O /tmp/checksums.txt \
 && cd /tmp && grep "pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" checksums.txt | sed "s#pocketbase_.*zip#pb.zip#" | sha256sum -c - \
 && unzip /tmp/pb.zip -d /pb && rm -f /tmp/pb.zip /tmp/checksums.txt \
 && adduser -D -H -u 10001 pocketbase \
 && mkdir -p /pb/pb_data && chown -R pocketbase /pb

COPY --chown=pocketbase pb_migrations /pb/pb_migrations
COPY --chown=pocketbase pb_hooks /pb/pb_hooks

USER pocketbase
WORKDIR /pb
EXPOSE 8090

# pb_data is a mounted volume (never baked into the image, never in Git).
CMD ["/pb/pocketbase", "serve", "--http=0.0.0.0:8090", "--dir=/pb/pb_data", \
     "--migrationsDir=/pb/pb_migrations", "--hooksDir=/pb/pb_hooks"]
