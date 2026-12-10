FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
ENV HOSTNAME=0.0.0.0
ENV CONVOY_DB_PATH=/var/lib/convoy/convoy.sqlite

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs \
    && install -d -m 0700 -o nextjs -g nodejs /var/lib/convoy

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

VOLUME ["/var/lib/convoy"]
USER nextjs
EXPOSE 8080
CMD ["node", "server.js"]
