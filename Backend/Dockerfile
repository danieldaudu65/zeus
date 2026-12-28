# Zeus Ajor server for Google Cloud Run.
# In the Cloud Run setup, choose Build type: Dockerfile, and source location: /Backend/Dockerfile
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY . .
# Cloud Run sets PORT itself. index.js listens on it.
EXPOSE 8080
USER node
CMD ["node", "index.js"]
