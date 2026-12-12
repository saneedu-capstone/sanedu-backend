FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
COPY schema_mvp_v2.sql ./
COPY ["TES MINAT BAKAT.md", "./"]
RUN npm run build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/schema_mvp_v2.sql ./schema_mvp_v2.sql
COPY --from=build ["/app/TES MINAT BAKAT.md", "./TES MINAT BAKAT.md"]
EXPOSE 5000
CMD ["npm", "start"]
