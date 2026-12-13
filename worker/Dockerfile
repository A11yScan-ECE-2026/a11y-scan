FROM mcr.microsoft.com/playwright:v1.56.1-noble
WORKDIR /app/worker
COPY worker/package*.json ./
RUN npm ci --omit=dev
COPY worker/src ./src
COPY worker/test ./test
COPY rules.js audit-target.js /app/
USER pwuser
CMD ["node", "src/worker.js"]
