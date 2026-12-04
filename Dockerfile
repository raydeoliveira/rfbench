FROM node:22-alpine

WORKDIR /app
COPY mcp-stdio-bridge.mjs tools-manifest.json ./

USER node
ENTRYPOINT ["node", "/app/mcp-stdio-bridge.mjs"]
