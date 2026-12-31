FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG VITE_APP_NAME=Zyra
ARG VITE_API_HOST=http://localhost:5000
ARG VITE_APP_HOST=http://localhost:5173
ARG VITE_DATA_MODE=api
ARG VITE_WORKING_DAYS=26

ENV VITE_APP_NAME=$VITE_APP_NAME
ENV VITE_API_HOST=$VITE_API_HOST
ENV VITE_APP_HOST=$VITE_APP_HOST
ENV VITE_DATA_MODE=$VITE_DATA_MODE
ENV VITE_WORKING_DAYS=$VITE_WORKING_DAYS

RUN npm run build

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
