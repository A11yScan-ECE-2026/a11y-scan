FROM node:24-bookworm-slim AS dashboard
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run lint
RUN npm run build

FROM mcr.microsoft.com/playwright:v1.56.1-noble
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
COPY --from=dashboard /frontend/dist ./frontend/dist
RUN mkdir -p data && chown pwuser data
USER pwuser
CMD ["npm","start"]
