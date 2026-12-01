FROM node:20-alpine
WORKDIR /app
COPY package.json ./package.json
COPY electron ./electron
COPY server ./server
RUN npm install --omit=dev ws@8.18.3
ENV FINEEXT_HUB_HOST=0.0.0.0
ENV FINEEXT_HUB_PORT=47910
ENV FINEEXT_DATA_DIR=/data
VOLUME ["/data"]
EXPOSE 47910
CMD ["node", "server/index.cjs"]
