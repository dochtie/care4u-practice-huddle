FROM node:24-bookworm-slim
WORKDIR /srv/huddle
COPY --chown=node:node package.json schema.sql server.js ./
COPY --chown=node:node public/ ./public/
RUN mkdir /data && chown node:node /data
USER node
ENV DATA_DIR=/data PORT=3000 HOST=0.0.0.0 SECURE_COOKIES=1
EXPOSE 3000
VOLUME /data
CMD ["node","server.js"]
