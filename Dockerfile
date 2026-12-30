# -------- Build stage --------
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copy csproj first for better layer caching
COPY CarPartsShop.API/CarPartsShop.API/CarPartsShop.API.csproj CarPartsShop.API/CarPartsShop.API/
RUN dotnet restore CarPartsShop.API/CarPartsShop.API/CarPartsShop.API.csproj

# Copy the API source and publish
COPY CarPartsShop.API/ CarPartsShop.API/
RUN dotnet publish CarPartsShop.API/CarPartsShop.API/CarPartsShop.API.csproj -c Release -o /app /p:UseAppHost=false

# -------- Runtime stage --------
FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app .
EXPOSE 8080

# Bind Kestrel dynamically to Render's PORT env var (defaults to 8080 locally)
ENTRYPOINT ["sh", "-c", "export ASPNETCORE_URLS=http://0.0.0.0:${PORT:-8080}; exec dotnet CarPartsShop.API.dll"]
