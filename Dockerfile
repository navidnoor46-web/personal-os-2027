# روی سرور ایران (آروان‌کلاد) با میرور بیلد کن:
#   docker compose build --build-arg NODE_IMAGE=docker.arvancloud.ir/library/node:22-alpine
# یا در .env بنویس: NODE_IMAGE=docker.arvancloud.ir/library/node:22-alpine
ARG NODE_IMAGE=node:22-alpine

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
RUN sed -i "s|https://cdn.alpinelinux.org|https://mirror.arvancloud.ir/alpine|g" /etc/apk/repositories 2>/dev/null; apk add --no-cache libc6-compat openssl
COPY package.json package-lock.json* ./
# اگر رجیستری npm روی سرور کند بود، در .env مقدار NPM_REGISTRY را به آینه داخلی بده.
ARG NPM_REGISTRY=
RUN if [ -n "$NPM_REGISTRY" ]; then npm config set registry "$NPM_REGISTRY"; fi \
 && (npm ci --no-audit --no-fund || npm install --no-audit --no-fund)

FROM ${NODE_IMAGE} AS builder
WORKDIR /app
RUN sed -i "s|https://cdn.alpinelinux.org|https://mirror.arvancloud.ir/alpine|g" /etc/apk/repositories 2>/dev/null; apk add --no-cache libc6-compat openssl
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# DATABASE_URL فقط برای generate/build لازم است؛ مقدار واقعی از compose می‌آید.
ENV DATABASE_URL="postgresql://personal_os:build-only@localhost:5432/personal_os?schema=public"
RUN npx prisma generate && npm run build

FROM ${NODE_IMAGE} AS runner
WORKDIR /app
RUN sed -i "s|https://cdn.alpinelinux.org|https://mirror.arvancloud.ir/alpine|g" /etc/apk/repositories 2>/dev/null; apk add --no-cache libc6-compat openssl wget
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# اسکیما و مایگریشن‌ها برای migrate deploy روی سرور
COPY --from=builder /app/prisma ./prisma
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
