FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY relay_server.mjs ./
ENV PORT=8787
EXPOSE 8787
CMD ["node", "relay_server.mjs"]
