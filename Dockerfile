# Trek Marathon API - Dockerfile
FROM node:20-alpine AS base

# Install dependencies
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# Generate Prisma client
COPY prisma.config.ts ./
COPY src/prisma/ ./src/prisma/
RUN npx prisma contract emit

# Build stage
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Production image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

# Create non-root user
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy application files
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/server.js ./server.js
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/src ./src
COPY --from=builder /app/utils ./utils
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/.env.example ./.env.example

# Copy frontend static files (served by Express at root)
COPY --from=builder /app/index.html ./index.html
COPY --from=builder /app/dashboard.html ./dashboard.html
COPY --from=builder /app/login.html ./login.html
COPY --from=builder /app/style.css ./style.css
COPY --from=builder /app/script.js ./script.js
COPY --from=builder /app/dashboard.js ./dashboard.js
COPY --from=builder /app/login.js ./login.js

# Set correct permissions
RUN chown -R nextjs:nodejs /app
USER nextjs

# Expose port (Render requires 10000)
EXPOSE 10000

# Start the server
CMD ["node", "server.js"]