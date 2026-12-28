FROM node:22-bookworm-slim AS build
WORKDIR /build
COPY package.json package-lock.json tsconfig.json tsconfig.build.json ./
RUN npm ci
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim
ARG MAUDE_VERSION=3.5.1
ARG MAUDE_SHA256=72ed1ca87e3b3d0dfc6ee1436baf154bf04c45ff97d521bec040c5e8dfc8f92c
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl unzip git \
  && curl -fsSL -o /tmp/maude.zip \
    "https://github.com/maude-lang/Maude/releases/download/Maude${MAUDE_VERSION}/Maude-${MAUDE_VERSION}-linux-x86_64.zip" \
  && echo "${MAUDE_SHA256}  /tmp/maude.zip" | sha256sum -c - \
  && unzip -q /tmp/maude.zip -d /opt/maude \
  && rm /tmp/maude.zip \
  && apt-get purge -y curl unzip && apt-get autoremove -y && rm -rf /var/lib/apt/lists/*
ENV MAUDE=/opt/maude/maude
WORKDIR /opt/spec-proof
COPY --from=build /build/dist ./dist
COPY --from=build /build/package.json ./
COPY kernel ./kernel
COPY skills ./skills
COPY agents ./agents
COPY examples/library ./examples/library
RUN ln -s /opt/spec-proof/dist/cli.js /usr/local/bin/spec-proof && chmod +x dist/cli.js
USER node
WORKDIR /work
ENTRYPOINT ["spec-proof"]
