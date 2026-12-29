# Zero-dependency Node 20 Alpine image — builds in ~3 seconds even on ArvanCloud!
ARG NODE_IMAGE=docker.arvancloud.ir/library/node:20-alpine
FROM ${NODE_IMAGE}

ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data

WORKDIR /app

COPY package.json server.js ./
COPY scripts ./scripts
COPY public ./public

RUN mkdir -p /data/backups && chown -R node:node /data /app

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
