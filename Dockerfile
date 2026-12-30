FROM python:3.12-slim-bookworm AS outdoor_media
WORKDIR /build
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg fonts-noto-cjk && rm -rf /var/lib/apt/lists/* && pip install --no-cache-dir Pillow
COPY data/outdoor-clip-production-plan.json data/outdoor-clip-production-plan.json
COPY scripts/render_outdoor_clips.py scripts/render_outdoor_clips.py
RUN python scripts/render_outdoor_clips.py

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
# Korean fonts are required when rendering the business-card SVG to PNG.
RUN apk add --no-cache font-noto-cjk fontconfig
COPY . .
COPY --from=outdoor_media /build/generated/outdoor-clips/ /app/generated/outdoor-clips/
RUN npm install --omit=dev --no-audit --no-fund
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 CMD node -e "require('node:http').get('http://127.0.0.1:'+(process.env.PORT||3000)+'/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"
CMD ["node", "server.js"]
