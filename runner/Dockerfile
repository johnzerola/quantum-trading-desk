FROM oven/bun:1-alpine
WORKDIR /app
COPY runner/package.json ./package.json
RUN bun install
COPY src/lib ./src/lib
COPY runner ./runner
ENV NODE_ENV=production DATA_FILE=/data/paper-state.json PORT=8787
VOLUME ["/data"]
EXPOSE 8787
CMD ["bun", "run", "runner/paper-server.ts"]
