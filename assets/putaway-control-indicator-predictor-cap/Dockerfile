# ── Stage 1: Build React UI ───────────────────────────────────────────────────
FROM node:22 AS ui-builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY app/react-ui/package.json ./app/react-ui/
RUN npm ci

COPY app/react-ui ./app/react-ui
RUN npm run build -w app/react-ui

# ── Stage 2: Production runtime ───────────────────────────────────────────────
FROM node:22-slim
WORKDIR /app

COPY package.json package-lock.json ./
COPY app/react-ui/package.json ./app/react-ui/
RUN npm ci --omit=dev

COPY srv ./srv
COPY db ./db
COPY --from=ui-builder /app/app/react-ui/dist ./app/react-ui/dist

EXPOSE 4004
ENV NODE_ENV=production

CMD ["npm", "start"]
