# Silver Star Parts — Full-Stack Automotive E-Commerce Platform

> **Live Demo (Simulation Mode):** All orders, payments (`DemoCard`), promo codes, VIN lookups, and maintenance schedules are simulated for portfolio/demo purposes — no real payments or real customer data are processed.

- **Client Storefront (Vite 8 + React 19):** https://mertmzzx.github.io/Car-Parts-Shop.github.io/
- **Admin Console (Vite 6 + React 19):** https://mertmzzx.github.io/Car-Parts-Shop.github.io/admin
- **Backend API (ASP.NET Core 8 on Render):** https://car-parts-shop-api.onrender.com (`/health`, `/health/ready`)

---

## Key Features

### Client Storefront (`CarPartsShop.Web/carpartsshop-client`)
- **Modern Design System:** Obsidian & cobalt palette, **Dark / Light Mode** (flash-free), full **BG / EN** localization, smooth animations, responsive from mobile (`390px`) to desktop (`1440px+`), studio automotive category photography.
- **Fast Vite 8 Build:** Route code-splitting (`React.lazy` + `Suspense`), vendor chunking, `ErrorBoundary`, tuned React Query caching/retry, SEO/OpenGraph tags, `sitemap.xml`, and PWA manifest.
- **Catalog & Discovery:** Live instant search dropdown, category filters, price range slider, **Vehicle Fitment Filter** (Make / Model / Year), **Quick-View Modal**, **Side-by-Side Product Compare** (up to 3 parts), **Recently Viewed** strip, and **Frequently Bought Together** recommendations.
- **Customer Garage & Tools:**
  - **My Garage** (`/garage`, `/account/garage`) with smart fitment badges on product cards and a simulated **VIN Decoder** (`Demo VIN` generator).
  - **Service Kits / Maintenance Bundles** (`/bundles`) with one-click *Add Kit to Cart*.
  - **Maintenance Schedule Planner** (`/maintenance`) based on mileage & vehicle make.
- **Shopping & Account:**
  - **Wishlist** (`/wishlist`, guest + server sync, *Move All to Cart*).
  - **Promo / Coupon Codes** (`WELCOME10`, `GARAGE15`, `VIP20`), **Free Shipping Progress Bar** (`€150` threshold), **3D Interactive Demo Card (`DemoCard`)** checkout simulator, and optional Stripe Test Mode integration.
  - **Back-in-Stock Alerts** (*Notify Me*) on out-of-stock parts, **Customer Reviews & Ratings** with verified-purchase badges, **One-Click Reorder**, **Printable / PDF Invoices**, **Return / RMA Requests**, **Loyalty / Rewards Tier Card** (`Bronze` / `Silver` / `Gold` / `Platinum`), **Public Order Tracking** (`/track`), **Recent Orders Activity Strip**, and **Searchable FAQ** (`/faq`).

### Admin Console (`CarPartsShop.Web/carpartsshop-admin`)
- **Executive Workspace:** Collapsible dark graphite sidebar, **Dark / Light Mode**, **BG / EN** toggle, **`Ctrl+K` Command Palette**, **`?` Keyboard Shortcuts modal**, and live **API Healthy** indicator dot.
- **Analytics Dashboard:** Revenue Over Time SVG chart (`7d` / `30d` / `90d`), Order Status Donut, **Order Funnel & Conversion** card, **Category Stock Value** chart, **Top-Selling Parts** leaderboard, **AOV & Inventory Value**, **Low Stock Alerts** (`+10`/`+25` quick restock), **Back-in-Stock Alerts**, one-click **`Simulate Order`** (Demo), and **`Export JSON`** summary report.
- **Full Management:** Orders (detail modal, status stepper, copy tracking link, printable invoice, CSV), Products (specs, vehicle fitment, inline stock edit, bulk restock/CSV, drag-and-drop image upload abstraction), Users (roles, lock/unlock, CSV), Reviews Moderation (`/reviews`), Promo Codes (`/promos`), Service Bundles (`/bundles`), Returns & RMA (`/returns`), and Audit Logs (`/logs`, table/timeline view, CSV).

### Backend API (`CarPartsShop.API`)
- **Stack:** ASP.NET Core 8 (`net8.0`), Entity Framework Core 9, PostgreSQL 18 (Neon, `aws-eu-central-1`), ASP.NET Identity, JWT + **SHA-256 Refresh Token Rotation**.
- **Security & Reliability:** Per-IP rate limiting (`429 ProblemDetails`), ownership/role enforcement, atomic stock/order/promo transactions, PostgreSQL `xmin` concurrency tokens, global exception handler, Brotli/Gzip compression, security headers, and `/health` + `/health/ready`.
- **Integrations (Graceful Fallbacks):** Resend Email (`IEmailService`), S3 / Neon Object Storage (`IFileStorageService` with magic-byte validation), Stripe Test Mode Checkout & HMAC Webhook, Simulated VIN Decoder, Maintenance Schedule Simulator, and Order/Shipping Cost Estimator.
- **Automated Tests:** `CarPartsShop.API.Tests` (xUnit — `174` tests) + Client Vitest (`20` tests) + Admin Vitest (`6` tests) = **200 automated tests**, verified automatically in GitHub Actions before every deployment.

---

## Tech Stack
| Layer | Technology |
| --- | --- |
| Backend | ASP.NET Core 8, EF Core 9, Npgsql, Identity, JWT, xUnit |
| Database | PostgreSQL 18 on [Neon](https://neon.tech) (`aws-eu-central-1`) |
| Hosting (API) | Docker on [Render](https://render.com) (`frankfurt`, `render.yaml`) |
| Storefront & Admin | React 19, Vite 8 / Vite 6, React Router 7, Bootstrap 5, TanStack Query 5 |
| CI / CD | GitHub Actions (`api-check` + Vite builds + GitHub Pages deploy) |

---

## Local Development

### Backend API
```powershell
docker compose up -d   # starts local PostgreSQL 18
dotnet build CarPartsShop.API/CarPartsShop.API.sln -c Release -m:1
dotnet test CarPartsShop.API/CarPartsShop.API.sln -c Release --no-build -m:1
```
Configure secrets locally with `dotnet user-secrets` or environment variables (`ConnectionStrings__DefaultConnection`, `Jwt__Key`, `AdminSeed__Password`). Never commit credentials to `appsettings.json`.

### Frontends
```powershell
cd CarPartsShop.Web/carpartsshop-client
npm install
npm run dev

cd ../carpartsshop-admin
npm install
npm run dev
```
Copy `.env.example` to `.env` and set `VITE_API_BASE_URL` if running against a local API.

---

## Demo Promo Codes
| Code | Discount | Minimum Order |
| --- | --- | --- |
| `WELCOME10` | 10% | €0 |
| `GARAGE15` | 15% | €100 |
| `VIP20` | 20% | €200 |
