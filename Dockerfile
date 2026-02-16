FROM node:20-bookworm-slim

WORKDIR /app

# Install backend and frontend dependencies.
COPY package*.json ./
COPY apps/web/package*.json ./apps/web/
RUN npm install && npm --prefix apps/web install

# Copy source and build backend + React frontend.
COPY . .
RUN npm run build \
  && VITE_API_BASE_URL= npm run web:build \
  && rm -rf web \
  && mkdir -p web \
  && cp -R apps/web/dist/. web/

RUN chmod +x /app/scripts/entrypoint.sh

ENV HOST=0.0.0.0
ENV PORT=10000
ENV DB_PATH=/var/data/ihis.db

EXPOSE 10000

CMD ["/app/scripts/entrypoint.sh"]
