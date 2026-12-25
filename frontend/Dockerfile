# Static frontend image. The API URL is baked in at build time.
#   docker build --build-arg API_URL=https://your-api.onrender.com/api -t nexora-web frontend
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG API_URL=http://localhost:4000/api
ENV API_URL=$API_URL
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html
EXPOSE 80
