# ── Stage 1: Build Vite frontend ─────────────────────────────────────────────
FROM node:20-slim AS frontend-build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm install

# Copy only what Vite needs to build
COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json postcss.config.js tailwind.config.ts ./
COPY client/ ./client/
COPY public/ ./public/

# Empty string = relative URLs → same-origin API calls (no CORS needed)
ARG VITE_DOC_API_URL=""
ENV VITE_DOC_API_URL=$VITE_DOC_API_URL

RUN npm run build:client

# ── Stage 2: Build ASP.NET Core API ──────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS backend-build
WORKDIR /src

COPY server/DocConverterApi/DocConverterApi.csproj .
RUN dotnet restore

COPY server/DocConverterApi/ .
RUN dotnet publish -c Release -o /app

# ── Stage 3: Runtime ──────────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/aspnet:9.0
WORKDIR /app

# LibreOffice (TDF build with pdfimport) + ffmpeg
ARG LO_VERSION=26.2.4
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       curl ca-certificates fontconfig \
       libxinerama1 libxrender1 libcairo2 libcups2 libsm6 \
       libnss3 libnspr4 libglib2.0-0 libx11-xcb1 libgomp1 \
       ffmpeg \
    && curl -fsSL -o /tmp/lo.tar.gz \
       "https://download.documentfoundation.org/libreoffice/stable/${LO_VERSION}/deb/x86_64/LibreOffice_${LO_VERSION}_Linux_x86-64_deb.tar.gz" \
    && mkdir -p /tmp/lo \
    && tar -xzf /tmp/lo.tar.gz -C /tmp/lo --strip-components=1 \
    && dpkg -i /tmp/lo/DEBS/*.deb \
    && rm -rf /tmp/lo /tmp/lo.tar.gz /var/lib/apt/lists/*

ENV SOFFICE_PATH=/opt/libreoffice26.2/program/soffice
ENV FFMPEG_PATH=/usr/bin/ffmpeg
# Railway injects $PORT at runtime; default to 8080 for plain `docker run`.
ENV PORT=8080
EXPOSE 8080

COPY --from=backend-build /app .
# Vite's dist/ becomes wwwroot — ASP.NET Core's static file middleware picks it up.
COPY --from=frontend-build /app/dist ./wwwroot

ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://+:${PORT} dotnet DocConverterApi.dll"]
