FROM node:20-alpine

WORKDIR /app

COPY package.json .
RUN npm install --production

COPY src/ ./src/
COPY public/ ./public/

RUN mkdir -p /data

ENV PORT=3000
ENV DB_PATH=/data/budget.db
ENV SESSION_SECRET=change-this-to-something-secret

EXPOSE 3000
CMD ["node", "src/server.js"]
