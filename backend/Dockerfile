FROM node:20-alpine AS builder
WORKDIR /app

COPY backend/package*.json ./backend/
COPY database/ ./database/

WORKDIR /app/backend
RUN npm install

COPY backend/src ./src
COPY backend/tsconfig.json ./tsconfig.json

RUN npx prisma generate --schema=../database/schema.prisma
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app/backend
ENV NODE_ENV=production

RUN apk add --no-cache openssl

COPY --from=builder /app/backend/package*.json ./
COPY --from=builder /app/backend/node_modules ./node_modules
COPY --from=builder /app/backend/dist ./dist
COPY --from=builder /app/database /app/database

RUN mkdir -p /app/backend/uploads

EXPOSE 4000
CMD ["sh", "-c", "npx prisma db push --schema=/app/database/schema.prisma && npx tsx /app/database/seed.ts || true; node dist/server.js"]
