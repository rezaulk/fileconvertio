FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src
COPY DocConverterApi.csproj .
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:9.0
WORKDIR /app

# LibreOffice headless does the actual document conversion (DOCX/PDF/HTML/TXT/RTF/ODT).
# Debian's packaged `libreoffice` metapackage ships WITHOUT the PDF-import
# filter (it requires pdfium, which Debian doesn't bundle for licensing/build
# reasons) - any PDF source conversion fails with "source file could not be
# loaded" even though DOCX/HTML/TXT sources work fine. Installing the
# official TDF .deb build instead pulls in the bundled pdfimport filter.
ARG LO_VERSION=26.2.4
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
       fontconfig libxinerama1 libxrender1 libcairo2 libcups2 libsm6 \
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
# Default port for local `docker run`. Railway overrides $PORT at runtime.
ENV PORT=8080
EXPOSE 8080

COPY --from=build /app .
# Use sh so $PORT is expanded at container start time (Railway injects it).
ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://+:${PORT} dotnet DocConverterApi.dll"]
