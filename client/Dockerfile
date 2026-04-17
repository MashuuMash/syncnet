# ===== BUILD STAGE =====
FROM node:20 AS build

WORKDIR /app

COPY client/package*.json ./
RUN npm install

COPY client .
RUN npm run build


# ===== PRODUCTION =====
FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx/nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]