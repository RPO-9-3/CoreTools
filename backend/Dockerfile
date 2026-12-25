FROM mcr.microsoft.com/dotnet/sdk:10.0 AS checker
WORKDIR /src
COPY backend/Checker/Checker.csproj Checker/
RUN dotnet restore Checker/Checker.csproj
COPY backend/Checker/Program.cs Checker/
COPY backend/catalog.json .
RUN dotnet publish Checker/Checker.csproj --no-restore -c Release -o /out

FROM node:24-bookworm-slim AS node
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble
WORKDIR /app
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /app/backend/node_modules backend/node_modules
COPY --from=checker /out checker/
COPY backend/*.js backend/catalog.json backend/
COPY frontend/ frontend/
COPY backend/start-cloud.sh /app/start-cloud.sh
RUN sed -i 's/\r$//' /app/start-cloud.sh && node --version && test -f checker/catalog.json
ENV DOTNET_PROCESSOR_COUNT=1
USER app
CMD ["/bin/bash", "/app/start-cloud.sh"]
