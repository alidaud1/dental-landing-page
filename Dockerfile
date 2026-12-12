# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_WEB3FORMS_KEY=""
ARG VITE_APPOINTMENT_ENDPOINT=""
ENV VITE_WEB3FORMS_KEY=$VITE_WEB3FORMS_KEY
ENV VITE_APPOINTMENT_ENDPOINT=$VITE_APPOINTMENT_ENDPOINT
RUN npm run build

# The same container serves the prerendered site and the optional staff API.
# With no ADMIN_PASSWORD_HASH the inbox is disabled and the browser retains
# the configured Web3Forms/custom-endpoint delivery route.
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 DATA_DIR=/app/data
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/node_modules/.prerender ./node_modules/.prerender
COPY --from=build --chown=node:node /app/node_modules/react ./node_modules/react
COPY --from=build --chown=node:node /app/node_modules/react-dom ./node_modules/react-dom
COPY --from=build --chown=node:node /app/node_modules/scheduler ./node_modules/scheduler
COPY --from=build --chown=node:node /app/node_modules/lucide-react ./node_modules/lucide-react
COPY --from=build --chown=node:node /app/server ./server
COPY --from=build --chown=node:node /app/shared ./shared
RUN mkdir /app/data && chown node:node /app/data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD wget --quiet --tries=1 --spider http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "server/index.mjs"]
