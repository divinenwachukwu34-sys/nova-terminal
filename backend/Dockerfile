# ─────────────────────────────────────────────────────────────
# NOVA Terminal — API image
# Build context: repository root
# ─────────────────────────────────────────────────────────────
FROM node:22-alpine AS build
RUN apk add --no-cache openssl libc6-compat
WORKDIR /app

# Install only the backend workspace (hoisted node_modules at the root).
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --workspace @nova/backend --include-workspace-root

COPY backend ./backend
RUN cd backend \
    && npx prisma generate --schema prisma/schema.prisma \
    && npm run build

FROM node:22-alpine AS runner
RUN apk add --no-cache openssl libc6-compat
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/backend/package.json ./backend/package.json
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/prisma ./backend/prisma

RUN mkdir -p /app/backend/data
WORKDIR /app/backend
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD wget -qO- http://127.0.0.1:4000/api/health || exit 1

CMD ["sh", "-c", "if [ \"$PERSISTENCE\" = \"postgres\" ]; then npx prisma db push --skip-generate; fi; node dist/index.js"]
