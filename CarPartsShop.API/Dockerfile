# Runtime image
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS base
WORKDIR /app
EXPOSE 8080

# Build image
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copy just the csproj and restore (double folder layout)
COPY CarPartsShop.API/CarPartsShop.API/CarPartsShop.API.csproj ./CarPartsShop.API/CarPartsShop.API/
RUN dotnet restore ./CarPartsShop.API/CarPartsShop.API/CarPartsShop.API.csproj

# Copy the rest of the API project
COPY CarPartsShop.API/ ./CarPartsShop.API/

# Publish
WORKDIR /src/CarPartsShop.API/CarPartsShop.API
RUN dotnet publish CarPartsShop.API.csproj -c Release -o /out /p:UseAppHost=false

# Final image
FROM base AS final
WORKDIR /app
COPY --from=build /out .
ENTRYPOINT ["sh", "-c", "export ASPNETCORE_URLS=http://0.0.0.0:${PORT:-8080}; exec dotnet CarPartsShop.API.dll"]
