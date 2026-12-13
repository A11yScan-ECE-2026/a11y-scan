
# La version de l'image doit correspondre à la version de "playwright" dans package.json
FROM mcr.microsoft.com/playwright:v1.49.1-noble
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY src ./src
RUN mkdir -p /data/screenshots && chown -R pwuser:pwuser /data
ENV NODE_ENV=production SCREENSHOT_DIR=/data/screenshots
USER pwuser
CMD ["node", "src/worker.js"]
