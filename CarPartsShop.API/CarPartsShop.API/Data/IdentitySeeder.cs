using CarPartsShop.API.Auth;
using CarPartsShop.API.Data.Seed;
using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;
using CarPartsShop.API.Models.Identity;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Net;
using System.Security.Cryptography;

namespace CarPartsShop.API.Data
{
    public static class IdentitySeeder
    {
        public static async Task SeedAsync(this IServiceProvider services, IConfiguration config)
        {
            using var scope = services.CreateScope();

            var roleMgr = scope.ServiceProvider.GetRequiredService<RoleManager<AppRole>>();
            var userMgr = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("IdentitySeeder");

            // Apply pending migrations once during startup
            await db.Database.MigrateAsync();

            // Roles
            foreach (var role in new[] { Roles.Customer, Roles.SalesAssistant, Roles.Administrator })
            {
                if (!await roleMgr.RoleExistsAsync(role))
                {
                    var roleResult = await roleMgr.CreateAsync(new AppRole { Name = role });
                    if (!roleResult.Succeeded)
                    {
                        logger.LogError("Failed to create role {Role}: {Errors}",
                            role,
                            string.Join("; ", roleResult.Errors.Select(e => e.Description)));
                    }
                }
            }

            var adminCfg = config.GetSection("AdminSeed");
            var adminUserName = adminCfg["UserName"];
            var adminEmail = adminCfg["Email"];
            var adminPassword = adminCfg["Password"];

            if (!string.IsNullOrWhiteSpace(adminUserName) &&
                !string.IsNullOrWhiteSpace(adminEmail) &&
                !string.IsNullOrWhiteSpace(adminPassword))
            {
                var admin = await userMgr.FindByNameAsync(adminUserName);
                if (admin == null)
                {
                    admin = new AppUser
                    {
                        UserName = adminUserName,
                        Email = adminEmail,
                        FirstName = "Admin",
                        LastName = "User"
                    };
                    var result = await userMgr.CreateAsync(admin, adminPassword);
                    if (result.Succeeded)
                    {
                        await userMgr.AddToRoleAsync(admin, Roles.Administrator);
                    }
                    else
                    {
                        logger.LogError("Failed to seed admin user {Email}: {Errors}",
                            adminEmail,
                            string.Join("; ", result.Errors.Select(e => e.Description)));
                    }
                }
                else if (!await userMgr.IsInRoleAsync(admin, Roles.Administrator))
                {
                    await userMgr.AddToRoleAsync(admin, Roles.Administrator);
                }
            }

            // Data Seed
            if (!await db.Categories.AnyAsync())
            {
                db.Categories.AddRange(
                    new Category { Name = "Brakes" },
                    new Category { Name = "Engine" },
                    new Category { Name = "Suspension" },
                    new Category { Name = "Filters" },
                    new Category { Name = "Electrical" },
                    new Category { Name = "Lighting" }
                );
                await db.SaveChangesAsync();
            }

            async Task<int> Cat(string name) =>
                (await db.Categories.FirstAsync(c => c.Name == name)).Id;

            if (!await db.Parts.AnyAsync())
            {
                db.Parts.AddRange(
                    new Part
                    {
                        Name = "Brake Pad Set",
                        Sku = "BRK-001",
                        Description = "High-performance ceramic pads.",
                        Price = 45.99m,
                        QuantityInStock = 82,
                        CategoryId = await Cat("Brakes"),
                        ImageUrl = null 
                    },
                    new Part
                    {
                        Name = "Brake Disc",
                        Sku = "BRK-002",
                        Description = "Vented disc for better cooling.",
                        Price = 69.50m,
                        QuantityInStock = 40,
                        CategoryId = await Cat("Brakes"),
                        ImageUrl = null
                    },
                    new Part
                    {
                        Name = "Oil Filter",
                        Sku = "ENG-OF-100",
                        Description = "OEM-grade engine oil filter.",
                        Price = 12.50m,
                        QuantityInStock = 201,
                        CategoryId = await Cat("Engine"),
                        ImageUrl = null
                    },
                    new Part
                    {
                        Name = "Timing Belt",
                        Sku = "ENG-TB-200",
                        Description = "Reinforced timing belt.",
                        Price = 39.90m,
                        QuantityInStock = 61,
                        CategoryId = await Cat("Engine"),
                        ImageUrl = null
                    },
                    new Part
                    {
                        Name = "Shock Absorber",
                        Sku = "SUS-003",
                        Description = "Gas-charged shock absorber.",
                        Price = 89.00m,
                        QuantityInStock = 30,
                        CategoryId = await Cat("Suspension"),
                        ImageUrl = null
                    },
                    new Part
                    {
                        Name = "Air Filter",
                        Sku = "FLT-AF-001",
                        Description = "High-flow air filter.",
                        Price = 17.99m,
                        QuantityInStock = 150,
                        CategoryId = await Cat("Filters"),
                        ImageUrl = null
                    },
                    new Part
                    {
                        Name = "Alternator",
                        Sku = "ELE-ALT-001",
                        Description = "12V high-output alternator.",
                        Price = 199.00m,
                        QuantityInStock = 15,
                        CategoryId = await Cat("Electrical"),
                        ImageUrl = null
                    },
                    new Part
                    {
                        Name = "H7 Bulb",
                        Sku = "LGT-H7-055",
                        Description = "Halogen bulb H7 55W.",
                        Price = 6.50m,
                        QuantityInStock = 302,
                        CategoryId = await Cat("Lighting"),
                        ImageUrl = null
                    }
                );

                await db.SaveChangesAsync();
            }

            // extra parts
            {
                var catMap = await db.Categories.ToDictionaryAsync(c => c.Name, c => c.Id);

                // placeholder image
                string PH2(string text) => $"https://placehold.co/400x300?text={WebUtility.UrlEncode(text)}";

                var moreParts = new[]
                {
                    // Brakes
                    new { Name = "Front Brake Pad Set Premium", Sku = "BRK-101", Desc = "Low-dust ceramic pads for quiet, confident stops.", Price = 54.99m, Qty = 60, Cat = "Brakes", Img = "Front Brake Pad Set" },
                    new { Name = "Rear Brake Pad Set",            Sku = "BRK-102", Desc = "OE-style semi-metallic pads.",                     Price = 39.99m, Qty = 85, Cat = "Brakes", Img = "Rear Brake Pads" },
                    new { Name = "Brake Caliper (Left Front)",    Sku = "BRK-201", Desc = "Remanufactured caliper with bracket.",             Price = 89.00m, Qty = 20, Cat = "Brakes", Img = "Brake Caliper LF" },
            
                    // Engine
                    new { Name = "Oil Filter Pro",                Sku = "ENG-OF-200", Desc = "High capacity filter for extended intervals.",  Price = 14.50m, Qty = 120, Cat = "Engine", Img = "Oil Filter Pro" },
                    new { Name = "Spark Plug Set (4pcs)",         Sku = "ENG-SP-010", Desc = "Iridium plugs for reliable ignition.",          Price = 24.99m, Qty = 150, Cat = "Engine", Img = "Spark Plug Set" },
                    new { Name = "Timing Chain Kit",              Sku = "ENG-TC-300", Desc = "Complete kit with guides and tensioner.",       Price = 169.00m, Qty = 12,  Cat = "Engine", Img = "Timing Chain Kit" },
            
                    // Suspension
                    new { Name = "Front Strut Assembly",          Sku = "SUS-STR-110", Desc = "Complete quick-strut assembly.",               Price = 129.00m, Qty = 18,  Cat = "Suspension", Img = "Front Strut" },
                    new { Name = "Lower Control Arm (Right)",     Sku = "SUS-CA-210",  Desc = "Forged arm with pre-installed bushing.",       Price = 79.00m,  Qty = 25,  Cat = "Suspension", Img = "Control Arm R" },
            
                    // Filters
                    new { Name = "Cabin Air Filter",              Sku = "FLT-CF-050",  Desc = "HEPA-grade cabin filter.",                     Price = 15.99m, Qty = 200, Cat = "Filters", Img = "Cabin Filter" },
                    new { Name = "Fuel Filter Inline",            Sku = "FLT-FF-070",  Desc = "High flow fuel filter.",                       Price = 19.49m, Qty = 140, Cat = "Filters", Img = "Fuel Filter" },
            
                    // Electrical
                    new { Name = "Starter Motor 12V",             Sku = "ELE-STA-040", Desc = "High-torque starter motor.",                   Price = 159.00m, Qty = 10,  Cat = "Electrical", Img = "Starter Motor" },
                    new { Name = "Battery 60Ah",                  Sku = "ELE-BAT-060", Desc = "Maintenance-free battery, 540A CCA.",          Price = 115.00m, Qty = 22,  Cat = "Electrical", Img = "Battery 60Ah" },
            
                    // Lighting
                    new { Name = "LED H7 Bulb (Pair)",            Sku = "LGT-H7-LED",  Desc = "Cool white LED upgrade, canbus ready.",        Price = 29.99m, Qty = 90,  Cat = "Lighting", Img = "LED H7 Pair" },
                    new { Name = "Headlight Assembly (Left)",     Sku = "LGT-HL-200",  Desc = "DOT-approved replacement housing.",            Price = 139.00m, Qty = 8,   Cat = "Lighting", Img = "Headlight Left" },
                };

                var existingSkus = await db.Parts
                    .AsNoTracking()
                    .Select(p => p.Sku)
                    .ToHashSetAsync(StringComparer.OrdinalIgnoreCase);

                foreach (var s in moreParts)
                {
                    if (!catMap.TryGetValue(s.Cat, out var catId))
                        continue; // skip if category missing

                    // skip if SKU already exists
                    if (existingSkus.Contains(s.Sku)) continue;

                    db.Parts.Add(new Part
                    {
                        Name = s.Name,
                        Sku = s.Sku,
                        Description = s.Desc,
                        Price = s.Price,
                        QuantityInStock = s.Qty,
                        CategoryId = catId,
                        ImageUrl = PH2(s.Img ?? s.Name) // use placeholder
                    });
                    existingSkus.Add(s.Sku);
                }

                if (db.ChangeTracker.HasChanges())
                    await db.SaveChangesAsync();
            }


            // Backfill inline SVG only for parts missing an image or using legacy placehold.co URLs
            // so custom image URLs configured by admins are preserved across restarts.
            var partsNeedingFallback = await db.Parts
                .Where(p => p.ImageUrl == null || p.ImageUrl == "" || p.ImageUrl.StartsWith("https://placehold.co/"))
                .ToListAsync();

            if (partsNeedingFallback.Count > 0)
            {
                foreach (var p in partsNeedingFallback)
                    p.ImageUrl = SvgDataUriHelper.BuildPlaceholderDataUri(p.Name ?? p.Sku);

                await db.SaveChangesAsync();
            }

            // One-time idempotent repair: encode any unencoded '#' in existing SVG data URIs as '%23'
            // so browsers do not truncate the data URI at '#'. Never touches http/https URLs.
            var svgPartsWithRawHash = await db.Parts
                .Where(p => p.ImageUrl != null &&
                            p.ImageUrl.StartsWith("data:image/svg+xml") &&
                            p.ImageUrl.Contains("#"))
                .ToListAsync();

            if (svgPartsWithRawHash.Count > 0)
            {
                foreach (var p in svgPartsWithRawHash)
                    p.ImageUrl = SvgDataUriHelper.EncodeHashIfSvgDataUri(p.ImageUrl);

                await db.SaveChangesAsync();
            }

            // Backfill realistic vehicle compatibility only where all 4 vehicle fields are null
            // so admin edits are never overwritten across restarts.
            var vehicleDefaults = new Dictionary<string, (string Make, string Model, int YearFrom, int YearTo)>(StringComparer.OrdinalIgnoreCase)
            {
                ["BRK-001"] = ("BMW", "3 Series", 2012, 2019),
                ["BRK-002"] = ("BMW", "3 Series", 2012, 2019),
                ["BRK-101"] = ("Mercedes-Benz", "C-Class", 2014, 2021),
                ["BRK-102"] = ("Audi", "A4", 2015, 2022),
                ["BRK-201"] = ("Volkswagen", "Golf", 2013, 2020),
                ["ENG-OF-100"] = ("Toyota", "Corolla", 2014, 2022),
                ["ENG-OF-200"] = ("BMW", "3 Series", 2012, 2019),
                ["ENG-TB-200"] = ("Volkswagen", "Golf", 2013, 2020),
                ["ENG-SP-010"] = ("Toyota", "Corolla", 2014, 2022),
                ["ENG-TC-300"] = ("Audi", "A4", 2015, 2022),
                ["SUS-003"] = ("Mercedes-Benz", "C-Class", 2014, 2021),
                ["SUS-STR-110"] = ("BMW", "3 Series", 2012, 2019),
                ["SUS-CA-210"] = ("Audi", "A4", 2015, 2022),
                ["FLT-AF-001"] = ("Toyota", "Corolla", 2014, 2022),
                ["FLT-CF-050"] = ("Mercedes-Benz", "C-Class", 2014, 2021),
                ["FLT-FF-070"] = ("Volkswagen", "Golf", 2013, 2020),
                ["ELE-ALT-001"] = ("BMW", "3 Series", 2012, 2019),
                ["ELE-STA-040"] = ("Volkswagen", "Golf", 2013, 2020),
                ["LGT-HL-200"] = ("Audi", "A4", 2015, 2022)
                // LGT-H7-055, LGT-H7-LED, ELE-BAT-060 intentionally left null (universal fit)
            };

            var partsNeedingVehicle = await db.Parts
                .Where(p => p.VehicleMake == null &&
                            p.VehicleModel == null &&
                            p.VehicleYearFrom == null &&
                            p.VehicleYearTo == null)
                .ToListAsync();

            var updatedVehicles = false;
            foreach (var p in partsNeedingVehicle)
            {
                if (vehicleDefaults.TryGetValue(p.Sku, out var v))
                {
                    p.VehicleMake = v.Make;
                    p.VehicleModel = v.Model;
                    p.VehicleYearFrom = v.YearFrom;
                    p.VehicleYearTo = v.YearTo;
                    updatedVehicles = true;
                }
            }

            if (updatedVehicles)
                await db.SaveChangesAsync();

            // Backfill realistic demo specs (Brand, OemNumber, WarrantyMonths) for all seeded parts
            // only where all 3 fields are null so admin edits are never overwritten.
            var specDefaults = new Dictionary<string, (string Brand, string Oem, int WarrantyMonths)>(StringComparer.OrdinalIgnoreCase)
            {
                ["BRK-001"] = ("Brembo", "34116794300", 24),
                ["BRK-002"] = ("Bosch", "34116854998", 24),
                ["BRK-101"] = ("Brembo", "A0074207520", 36),
                ["BRK-102"] = ("Bosch", "8K0698451A", 24),
                ["BRK-201"] = ("Valeo", "5G0615123D", 24),
                ["ENG-OF-100"] = ("Mann-Filter", "04152-YZZA6", 12),
                ["ENG-OF-200"] = ("Mahle", "11427640862", 12),
                ["ENG-TB-200"] = ("Bosch", "04L109119A", 24),
                ["ENG-SP-010"] = ("NGK", "90919-01253", 24),
                ["ENG-TC-300"] = ("SKF", "06H109158J", 36),
                ["SUS-003"] = ("Sachs", "A2053204930", 24),
                ["SUS-STR-110"] = ("Sachs", "31316791551", 36),
                ["SUS-CA-210"] = ("SKF", "8K0407694S", 24),
                ["FLT-AF-001"] = ("Mann-Filter", "17801-0T030", 12),
                ["FLT-CF-050"] = ("Mahle", "A2058350147", 12),
                ["FLT-FF-070"] = ("Bosch", "5Q0127177", 12),
                ["ELE-ALT-001"] = ("Valeo", "12317605478", 24),
                ["ELE-STA-040"] = ("Bosch", "02Z911023H", 24),
                ["ELE-BAT-060"] = ("Varta", "560408054", 36),
                ["LGT-H7-055"] = ("Osram", "64210", 12),
                ["LGT-H7-LED"] = ("Osram", "64210DWX", 24),
                ["LGT-HL-200"] = ("Valeo", "8W0941043", 24)
            };

            var partsNeedingSpecs = await db.Parts
                .Where(p => p.Brand == null && p.OemNumber == null && p.WarrantyMonths == null)
                .ToListAsync();

            var updatedSpecs = false;
            foreach (var p in partsNeedingSpecs)
            {
                if (specDefaults.TryGetValue(p.Sku, out var spec))
                {
                    p.Brand = spec.Brand;
                    p.OemNumber = spec.Oem;
                    p.WarrantyMonths = spec.WarrantyMonths;
                    updatedSpecs = true;
                }
            }

            if (updatedSpecs)
                await db.SaveChangesAsync();

            // Seed expanded MegaParts / BestAuto-style real catalog (4 extra categories + 130+ authentic parts)
            // Idempotent by category name and unique SKU; keeps ImageUrl = null so category photos render cleanly.
            await RealCatalogSeeder.SeedAsync(db, logger);

            // Helper to generate a strong random password for non-privileged demo accounts
            static string GenerateDemoPassword(string? configured)
            {
                if (!string.IsNullOrWhiteSpace(configured))
                    return configured.Trim();
                var random = Convert.ToBase64String(RandomNumberGenerator.GetBytes(18));
                return $"Dm!{random}a9";
            }

            var demoPassword = config["DemoSeed:Password"];

            // Ensure non-privileged simulated demo accounts exist
            async Task<AppUser> EnsureDemoAccountAsync(string email, string firstName, string lastName, string role)
            {
                var existing = await userMgr.FindByEmailAsync(email);
                if (existing != null)
                {
                    if (!await userMgr.IsInRoleAsync(existing, role))
                        await userMgr.AddToRoleAsync(existing, role);
                    return existing;
                }

                var created = new AppUser
                {
                    UserName = email,
                    Email = email,
                    FirstName = firstName,
                    LastName = lastName,
                    EmailConfirmed = true
                };

                var res = await userMgr.CreateAsync(created, GenerateDemoPassword(demoPassword));
                if (res.Succeeded)
                {
                    await userMgr.AddToRoleAsync(created, role);
                }
                else
                {
                    logger.LogWarning("Failed to seed demo user {Email}: {Errors}",
                        email, string.Join("; ", res.Errors.Select(e => e.Description)));
                }
                return created;
            }

            var demoCustomerUser = await EnsureDemoAccountAsync("customer@demo.shop", "Alex", "Mercer", Roles.Customer);
            await EnsureDemoAccountAsync("sales@demo.shop", "Maya", "Lin", Roles.SalesAssistant);

            var demoCustomer = await db.Customers.FirstOrDefaultAsync(c => c.UserId == demoCustomerUser.Id);
            if (demoCustomer == null && !string.IsNullOrEmpty(demoCustomerUser.Id))
            {
                demoCustomer = new Customer
                {
                    UserId = demoCustomerUser.Id,
                    FirstName = demoCustomerUser.FirstName ?? "Alex",
                    LastName = demoCustomerUser.LastName ?? "Mercer",
                    Email = demoCustomerUser.Email ?? "customer@demo.shop",
                    Phone = "+1 555-0148",
                    AddressLine1 = "742 Evergreen Terrace",
                    City = "Austin",
                    State = "TX",
                    PostalCode = "78701",
                    Country = "USA"
                };
                db.Customers.Add(demoCustomer);
                await db.SaveChangesAsync();
            }

            // Seed ~18 realistic simulated orders across the past 30 days whenever the demo customer has no orders yet
            // (so live databases that already had 1-2 test orders still receive the rich demo dataset).
            if (demoCustomer != null && !await db.Orders.AnyAsync(o => o.Customer != null && o.Customer.Email == "customer@demo.shop"))
            {
                var allParts = await db.Parts.AsNoTracking().ToDictionaryAsync(p => p.Sku, StringComparer.OrdinalIgnoreCase);
                var now = DateTime.UtcNow;

                var orderTemplates = new[]
                {
                    new { DaysAgo = 29, Status = OrderStatus.Delivered, Method = "DemoCard", Promo = (string?)"WELCOME10", PromoPct = 10, ShipName = ("Marcus", "Vance"), City = "Denver", State = "CO", Zip = "80202", Items = new[] { ("BRK-001", 2), ("BRK-002", 2) } },
                    new { DaysAgo = 27, Status = OrderStatus.Delivered, Method = "Cash", Promo = (string?)null, PromoPct = 0, ShipName = ("Elena", "Rostova"), City = "Seattle", State = "WA", Zip = "98101", Items = new[] { ("ENG-OF-100", 3), ("ENG-SP-010", 1) } },
                    new { DaysAgo = 25, Status = OrderStatus.Delivered, Method = "DemoCard", Promo = (string?)"GARAGE15", PromoPct = 15, ShipName = ("Liam", "O'Connor"), City = "Chicago", State = "IL", Zip = "60601", Items = new[] { ("SUS-003", 2) } },
                    new { DaysAgo = 23, Status = OrderStatus.Cancelled, Method = "Cash", Promo = (string?)null, PromoPct = 0, ShipName = ("Noah", "Patel"), City = "Miami", State = "FL", Zip = "33101", Items = new[] { ("ELE-ALT-001", 1) } },
                    new { DaysAgo = 21, Status = OrderStatus.Delivered, Method = "DemoCard", Promo = (string?)null, PromoPct = 0, ShipName = ("Sofia", "Martinez"), City = "Phoenix", State = "AZ", Zip = "85001", Items = new[] { ("BRK-101", 1), ("FLT-CF-050", 2) } },
                    new { DaysAgo = 19, Status = OrderStatus.Delivered, Method = "DemoCard", Promo = (string?)"GARAGE15", PromoPct = 15, ShipName = ("Daniel", "Kim"), City = "Boston", State = "MA", Zip = "02108", Items = new[] { ("ENG-TC-300", 1), ("BRK-102", 1) } },
                    new { DaysAgo = 18, Status = OrderStatus.Delivered, Method = "Cash", Promo = (string?)null, PromoPct = 0, ShipName = ("Chloe", "Bennett"), City = "Portland", State = "OR", Zip = "97201", Items = new[] { ("LGT-H7-055", 4), ("FLT-AF-001", 2) } },
                    new { DaysAgo = 16, Status = OrderStatus.Shipped, Method = "DemoCard", Promo = (string?)"GARAGE15", PromoPct = 15, ShipName = ("Lucas", "Fischer"), City = "Atlanta", State = "GA", Zip = "30301", Items = new[] { ("SUS-STR-110", 2), ("ENG-OF-200", 2) } },
                    new { DaysAgo = 14, Status = OrderStatus.Delivered, Method = "DemoCard", Promo = (string?)"WELCOME10", PromoPct = 10, ShipName = ("Amara", "Okafor"), City = "Dallas", State = "TX", Zip = "75201", Items = new[] { ("ELE-BAT-060", 1), ("LGT-H7-LED", 2) } },
                    new { DaysAgo = 12, Status = OrderStatus.Shipped, Method = "Cash", Promo = (string?)null, PromoPct = 0, ShipName = ("Ethan", "Wright"), City = "San Diego", State = "CA", Zip = "92101", Items = new[] { ("BRK-201", 1), ("FLT-FF-070", 2) } },
                    new { DaysAgo = 10, Status = OrderStatus.Delivered, Method = "DemoCard", Promo = (string?)null, PromoPct = 0, ShipName = ("Hannah", "Weber"), City = "Nashville", State = "TN", Zip = "37201", Items = new[] { ("BRK-001", 1), ("ENG-OF-200", 3) } },
                    new { DaysAgo = 9, Status = OrderStatus.Cancelled, Method = "DemoCard", Promo = (string?)null, PromoPct = 0, ShipName = ("Owen", "Brooks"), City = "Detroit", State = "MI", Zip = "48201", Items = new[] { ("LGT-HL-200", 1) } },
                    new { DaysAgo = 7, Status = OrderStatus.Shipped, Method = "DemoCard", Promo = (string?)"WELCOME10", PromoPct = 10, ShipName = ("Zara", "Ali"), City = "Charlotte", State = "NC", Zip = "28201", Items = new[] { ("SUS-CA-210", 1), ("BRK-102", 2) } },
                    new { DaysAgo = 6, Status = OrderStatus.Processing, Method = "DemoCard", Promo = (string?)null, PromoPct = 0, ShipName = ("Ryan", "Cooper"), City = "Minneapolis", State = "MN", Zip = "55401", Items = new[] { ("ENG-TB-200", 2), ("FLT-FF-070", 1) } },
                    new { DaysAgo = 4, Status = OrderStatus.Shipped, Method = "Cash", Promo = (string?)null, PromoPct = 0, ShipName = ("Mia", "Tanaka"), City = "San Jose", State = "CA", Zip = "95101", Items = new[] { ("LGT-H7-LED", 3), ("ENG-SP-010", 2) } },
                    new { DaysAgo = 3, Status = OrderStatus.Processing, Method = "DemoCard", Promo = (string?)"GARAGE15", PromoPct = 15, ShipName = ("Julian", "Ross"), City = "Raleigh", State = "NC", Zip = "27601", Items = new[] { ("BRK-101", 2), ("SUS-003", 1) } },
                    new { DaysAgo = 1, Status = OrderStatus.Pending, Method = "DemoCard", Promo = (string?)null, PromoPct = 0, ShipName = ("Nora", "Lindqvist"), City = "Columbus", State = "OH", Zip = "43004", Items = new[] { ("ELE-STA-040", 1), ("ELE-BAT-060", 1) } },
                    new { DaysAgo = 0, Status = OrderStatus.Pending, Method = "DemoCard", Promo = (string?)"WELCOME10", PromoPct = 10, ShipName = ("Alex", "Mercer"), City = "Austin", State = "TX", Zip = "78701", Items = new[] { ("BRK-001", 1), ("FLT-AF-001", 1), ("LGT-H7-055", 2) } }
                };

                var refIndex = 1001;
                foreach (var tpl in orderTemplates)
                {
                    var orderItems = new List<OrderItem>();
                    decimal subtotal = 0m;
                    foreach (var (sku, qty) in tpl.Items)
                    {
                        if (!allParts.TryGetValue(sku, out var part)) continue;
                        orderItems.Add(new OrderItem
                        {
                            PartId = part.Id,
                            Quantity = qty,
                            UnitPrice = part.Price
                        });
                        subtotal += part.Price * qty;
                    }
                    if (orderItems.Count == 0) continue;

                    var discountAmount = tpl.PromoPct > 0
                        ? Math.Round(subtotal * tpl.PromoPct / 100m, 2, MidpointRounding.AwayFromZero)
                        : 0m;
                    var discountedSubtotal = Math.Max(0m, subtotal - discountAmount);
                    var tax = Math.Round(discountedSubtotal * 0.20m, 2, MidpointRounding.AwayFromZero);
                    var createdAt = now.AddDays(-tpl.DaysAgo).AddMinutes(-(refIndex % 90));

                    var notes = new List<string>();
                    if (OrderDomainRules.IsDemoCardPayment(tpl.Method))
                        notes.Add(OrderDomainRules.BuildDemoCardHistoryNote($"DEMO{refIndex}"));
                    if (!string.IsNullOrEmpty(tpl.Promo))
                        notes.Add($"Promo code {tpl.Promo} applied (-${discountAmount:0.00}, {tpl.PromoPct}% off).");

                    var history = new List<OrderStatusHistory>
                    {
                        new OrderStatusHistory
                        {
                            Status = OrderStatus.Pending,
                            ChangedAt = createdAt,
                            Note = notes.Count > 0 ? string.Join(" ", notes) : null
                        }
                    };

                    if (tpl.Status is OrderStatus.Processing or OrderStatus.Shipped or OrderStatus.Delivered)
                        history.Add(new OrderStatusHistory { Status = OrderStatus.Processing, ChangedAt = createdAt.AddHours(2) });
                    if (tpl.Status is OrderStatus.Shipped or OrderStatus.Delivered)
                        history.Add(new OrderStatusHistory { Status = OrderStatus.Shipped, ChangedAt = createdAt.AddHours(18) });
                    if (tpl.Status == OrderStatus.Delivered)
                        history.Add(new OrderStatusHistory { Status = OrderStatus.Delivered, ChangedAt = createdAt.AddDays(2) });
                    if (tpl.Status == OrderStatus.Cancelled)
                        history.Add(new OrderStatusHistory { Status = OrderStatus.Cancelled, ChangedAt = createdAt.AddHours(4), Note = "Simulated cancellation (demo order)." });

                    db.Orders.Add(new Order
                    {
                        CustomerId = demoCustomer.Id,
                        CreatedAt = createdAt,
                        Subtotal = subtotal,
                        Tax = tax,
                        Total = Math.Max(0m, discountedSubtotal + tax),
                        PromoCode = tpl.Promo,
                        DiscountAmount = discountAmount,
                        Status = tpl.Status,
                        Items = orderItems,
                        StatusHistory = history,
                        ShipFirstName = tpl.ShipName.Item1,
                        ShipLastName = tpl.ShipName.Item2,
                        ShipAddressLine1 = $"{100 + (refIndex % 800)} Demo Parkway",
                        ShipCity = tpl.City,
                        ShipState = tpl.State,
                        ShipPostalCode = tpl.Zip,
                        ShipCountry = "USA",
                        ShipPhone = "+1 555-0199",
                        ShippingMethod = "Standard",
                        PaymentMethod = tpl.Method
                    });
                    refIndex++;
                }

                await db.SaveChangesAsync();
            }

            // Seed ~20 realistic simulated product reviews (only when ProductReviews table is empty)
            if (!await db.ProductReviews.AnyAsync())
            {
                var partsBySku = await db.Parts.AsNoTracking().ToDictionaryAsync(p => p.Sku, p => p.Id, StringComparer.OrdinalIgnoreCase);
                var now = DateTime.UtcNow;

                var reviewSeeds = new[]
                {
                    ("BRK-001", "seed-rev-01", "Marcus Vance", 5, "Silent and strong braking", "Installed on my F30 328i in under an hour. Zero squeal and much less dust than OEM.", true, 26),
                    ("BRK-001", "seed-rev-02", "Elena Rostova", 5, "Exact OEM fitment", "Clipped right into the factory calipers. Braking feel is progressive and solid.", true, 18),
                    ("BRK-001", "seed-rev-03", "Daniel Kim", 4, "Great pads for the price", "Very happy after 1,500 miles. Slightly firmer bite once warmed up.", false, 9),
                    ("BRK-002", "seed-rev-04", "Liam O'Connor", 5, "Smooth rotors, no warping", "Coating kept the hats rust-free and paired seamlessly with ceramic pads.", true, 22),
                    ("BRK-101", "seed-rev-05", "Sofia Martinez", 5, "Low dust on my C300", "Wheels stay noticeably cleaner and highway stops feel rock solid.", true, 19),
                    ("BRK-101", "seed-rev-06", "Julian Ross", 4, "Solid daily driver upgrade", "Good stopping power and came with fresh hardware.", true, 4),
                    ("BRK-102", "seed-rev-07", "Zara Ali", 4, "Reliable rear pads", "Clean packaging and easy swap on the rear axle of my A4.", true, 8),
                    ("ENG-OF-100", "seed-rev-08", "Hannah Weber", 5, "Top-quality filter media", "Mann-Filter never disappoints. Gasket seals cleanly with no drips.", true, 21),
                    ("ENG-OF-100", "seed-rev-09", "Chloe Bennett", 5, "Always keep spares on hand", "Bought three for regular Corolla oil changes. Genuine spec.", true, 11),
                    ("ENG-OF-200", "seed-rev-10", "Owen Brooks", 5, "Clean fit and O-rings included", "Mahle quality matches dealer parts at half the cost.", true, 15),
                    ("ENG-SP-010", "seed-rev-11", "Mia Tanaka", 5, "Smoother cold starts", "Pre-gapped accurately and engine idles noticeably smoother.", true, 7),
                    ("ENG-TB-200", "seed-rev-12", "Ryan Cooper", 4, "Good reinforcement", "Teeth profile looks sharp and belt runs quiet after install.", false, 6),
                    ("ENG-TC-300", "seed-rev-13", "Daniel Kim", 5, "Complete kit saved time", "Every guide and tensioner matched factory torque specs.", true, 14),
                    ("SUS-003", "seed-rev-14", "Liam O'Connor", 5, "Restored factory ride", "Night and day difference over potholes on my C-Class.", true, 20),
                    ("SUS-STR-110", "seed-rev-15", "Lucas Fischer", 4, "Quick strut saved hours", "No spring compressor needed. Ride height settled evenly.", true, 13),
                    ("FLT-AF-001", "seed-rev-16", "Chloe Bennett", 5, "Crisp fit in the airbox", "Direct drop-in replacement. Noticeably cleaner airflow.", true, 16),
                    ("FLT-CF-050", "seed-rev-17", "Sofia Martinez", 5, "Fresh cabin air immediately", "HEPA pleating is thick and eliminated musty AC smells.", true, 12),
                    ("ELE-BAT-060", "seed-rev-18", "Amara Okafor", 5, "Strong cold cranking", "Dropped right in and spun the starter instantly at 28F.", true, 10),
                    ("LGT-H7-055", "seed-rev-19", "Alex Mercer", 4, "Good stock halogen output", "Easy backup bulbs to keep in the glovebox.", true, 5),
                    ("LGT-H7-LED", "seed-rev-20", "Mia Tanaka", 5, "Clean beam, no canbus errors", "Big visibility boost at night with crisp white color temperature.", true, 3)
                };

                foreach (var (sku, userId, author, rating, title, comment, verified, daysAgo) in reviewSeeds)
                {
                    if (!partsBySku.TryGetValue(sku, out var partId)) continue;
                    db.ProductReviews.Add(new ProductReview
                    {
                        PartId = partId,
                        UserId = userId,
                        AuthorName = author,
                        Rating = rating,
                        Title = title,
                        Comment = comment,
                        VerifiedPurchase = verified,
                        CreatedAt = now.AddDays(-daysAgo)
                    });
                }

                await db.SaveChangesAsync();
            }

            // Seed demo promo codes (only when PromoCodes table is empty)
            if (!await db.PromoCodes.AnyAsync())
            {
                var now = DateTime.UtcNow;
                db.PromoCodes.AddRange(
                    new PromoCode
                    {
                        Code = "WELCOME10",
                        Description = "Welcome discount — 10% off any order.",
                        DiscountPercent = 10,
                        MinOrderAmount = 0m,
                        MaxUses = null,
                        TimesUsed = 0,
                        IsActive = true,
                        CreatedAt = now
                    },
                    new PromoCode
                    {
                        Code = "GARAGE15",
                        Description = "15% off orders of $100 or more.",
                        DiscountPercent = 15,
                        MinOrderAmount = 100m,
                        MaxUses = 500,
                        TimesUsed = 0,
                        IsActive = true,
                        CreatedAt = now
                    },
                    new PromoCode
                    {
                        Code = "VIP20",
                        Description = "VIP bundle savings — 20% off orders of $200 or more.",
                        DiscountPercent = 20,
                        MinOrderAmount = 200m,
                        MaxUses = 200,
                        TimesUsed = 0,
                        IsActive = true,
                        CreatedAt = now
                    });

                await db.SaveChangesAsync();
            }

            // Seed 4 realistic demo service kits / maintenance bundles (only when PartBundles is empty)
            if (!await db.PartBundles.AnyAsync())
            {
                var partsBySku = await db.Parts.AsNoTracking().ToDictionaryAsync(p => p.Sku, p => p.Id, StringComparer.OrdinalIgnoreCase);
                var now = DateTime.UtcNow;

                var bundleSeeds = new[]
                {
                    new
                    {
                        Name = "BMW 3 Series Brake Service Kit",
                        Slug = "bmw-3-series-brake-service-kit",
                        Desc = "Complete front ceramic brake pads, vented discs, and a Mahle oil filter for routine BMW 3 Series servicing.",
                        Discount = 12,
                        Make = (string?)"BMW",
                        Model = (string?)"3 Series",
                        YearFrom = (int?)2012,
                        YearTo = (int?)2019,
                        Items = new[] { ("BRK-001", 1), ("BRK-002", 2), ("ENG-OF-200", 1) }
                    },
                    new
                    {
                        Name = "Audi A4 Maintenance Kit",
                        Slug = "audi-a4-maintenance-kit",
                        Desc = "Keep your Audi A4 running tight with rear brake pads, timing chain kit, and forged lower control arm.",
                        Discount = 10,
                        Make = (string?)"Audi",
                        Model = (string?)"A4",
                        YearFrom = (int?)2015,
                        YearTo = (int?)2022,
                        Items = new[] { ("BRK-102", 1), ("ENG-TC-300", 1), ("SUS-CA-210", 1) }
                    },
                    new
                    {
                        Name = "VW Golf Electrical & Lighting Kit",
                        Slug = "vw-golf-electrical-lighting-kit",
                        Desc = "High-torque starter motor paired with inline fuel filter and front brake caliper for Volkswagen Golf.",
                        Discount = 10,
                        Make = (string?)"Volkswagen",
                        Model = (string?)"Golf",
                        YearFrom = (int?)2013,
                        YearTo = (int?)2020,
                        Items = new[] { ("ELE-STA-040", 1), ("FLT-FF-070", 1), ("BRK-201", 1) }
                    },
                    new
                    {
                        Name = "Universal Essentials Kit",
                        Slug = "universal-essentials-kit",
                        Desc = "Universal reliability pack featuring a 60Ah Varta battery, LED H7 upgrade pair, and spare halogen H7 bulbs.",
                        Discount = 15,
                        Make = (string?)null,
                        Model = (string?)null,
                        YearFrom = (int?)null,
                        YearTo = (int?)null,
                        Items = new[] { ("ELE-BAT-060", 1), ("LGT-H7-055", 2), ("LGT-H7-LED", 1) }
                    }
                };

                foreach (var b in bundleSeeds)
                {
                    var bundleItems = new List<PartBundleItem>();
                    foreach (var (sku, qty) in b.Items)
                    {
                        if (partsBySku.TryGetValue(sku, out var partId))
                            bundleItems.Add(new PartBundleItem { PartId = partId, Quantity = qty });
                    }
                    if (bundleItems.Count == 0) continue;

                    db.PartBundles.Add(new PartBundle
                    {
                        Name = b.Name,
                        Slug = b.Slug,
                        Description = b.Desc,
                        DiscountPercent = b.Discount,
                        VehicleMake = b.Make,
                        VehicleModel = b.Model,
                        VehicleYearFrom = b.YearFrom,
                        VehicleYearTo = b.YearTo,
                        IsActive = true,
                        CreatedAt = now,
                        Items = bundleItems
                    });
                }

                await db.SaveChangesAsync();
            }

            // Seed 6 realistic demo product Q&As (only when PartQuestions table is empty)
            if (!await db.PartQuestions.AnyAsync())
            {
                var partsBySku = await db.Parts.AsNoTracking().ToDictionaryAsync(p => p.Sku, p => p.Id, StringComparer.OrdinalIgnoreCase);
                var now = DateTime.UtcNow;

                var questionSeeds = new[]
                {
                    ("BRK-001", "Martin K.", "Do these ceramic pads include wear sensors for the F30 328i?", "These pads match OEM calipers and include anti-rattle shims; the electronic wear sensor is sold separately.", "sales@demo.shop", 14, 13),
                    ("BRK-002", "Elena P.", "Are the brake discs sold as a pair or individually?", "Listed price is per single vented disc. We recommend ordering quantity 2 for a full axle replacement.", "sales@demo.shop", 10, 9),
                    ("ENG-OF-100", "Viktor D.", "Does this filter come with a replacement drain plug crush washer?", "It includes the full housing O-ring seal set. A fresh crush washer should be ordered separately if needed.", "sales@demo.shop", 8, 7),
                    ("SUS-003", "Georgi S.", "Is a spring compressor required when installing this shock absorber?", "This unit is a gas-charged damper only; reuse your factory springs or consider a quick-strut assembly if available.", "sales@demo.shop", 5, 4),
                    ("LGT-H7-LED", "Anna M.", "Will these LED bulbs trigger a bulb-out warning on my dashboard?", "They are CANBUS-ready and include built-in decoders compatible with most modern European vehicles.", "sales@demo.shop", 3, 2),
                    ("ELE-BAT-060", "Nikolay T.", "Is this 60Ah battery AGM or standard lead-acid?", (string?)null, (string?)null, 1, 0)
                };

                foreach (var (sku, author, question, answer, answeredBy, askedDaysAgo, answeredDaysAgo) in questionSeeds)
                {
                    if (!partsBySku.TryGetValue(sku, out var partId)) continue;
                    db.PartQuestions.Add(new PartQuestion
                    {
                        PartId = partId,
                        AuthorName = author,
                        Question = question,
                        Answer = answer,
                        AnsweredBy = answeredBy,
                        CreatedAt = now.AddDays(-askedDaysAgo),
                        AnsweredAt = answer != null ? now.AddDays(-answeredDaysAgo) : null
                    });
                }

                await db.SaveChangesAsync();
            }

            // Seed 3 realistic simulated contact inquiries (only when ContactMessages table is empty)
            if (!await db.ContactMessages.AnyAsync())
            {
                var now = DateTime.UtcNow;
                db.ContactMessages.AddRange(
                    new ContactMessage
                    {
                        Name = "Stefan Nikolov",
                        Email = "stefan.n@demo.shop",
                        Subject = "Bulk brake kit quote",
                        Message = "Hello! Do you offer fleet pricing if we order five BMW 3 Series Brake Service Kits for our independent workshop?",
                        Status = ContactDomainRules.New,
                        CreatedAt = now.AddHours(-6)
                    },
                    new ContactMessage
                    {
                        Name = "Raya Georgieva",
                        Email = "raya.g@demo.shop",
                        Subject = "Express shipping availability",
                        Message = "Could you confirm whether the Audi A4 Timing Chain Kit can ship out today via courier?",
                        Status = ContactDomainRules.New,
                        CreatedAt = now.AddDays(-1)
                    },
                    new ContactMessage
                    {
                        Name = "Peter Stoyanov",
                        Email = "peter.s@demo.shop",
                        Subject = "Warranty claim question",
                        Message = "Thanks for confirming the 24-month warranty coverage on the Bosch brake discs!",
                        Status = ContactDomainRules.Replied,
                        CreatedAt = now.AddDays(-4),
                        UpdatedAt = now.AddDays(-3)
                    });

                await db.SaveChangesAsync();
            }

            // Seed 4 simulated newsletter subscribers (only when NewsletterSubscribers table is empty)
            if (!await db.NewsletterSubscribers.AnyAsync())
            {
                var now = DateTime.UtcNow;
                db.NewsletterSubscribers.AddRange(
                    new NewsletterSubscriber { Email = "garage.club@demo.shop", SubscribedAt = now.AddDays(-12) },
                    new NewsletterSubscriber { Email = "diy.wrench@demo.shop", SubscribedAt = now.AddDays(-7) },
                    new NewsletterSubscriber { Email = "touring.fan@demo.shop", SubscribedAt = now.AddDays(-3) },
                    new NewsletterSubscriber { Email = "trackday.bg@demo.shop", SubscribedAt = now.AddHours(-10) });

                await db.SaveChangesAsync();
            }

            // Seed 1 simulated pending return request (only when ReturnRequests table is empty and an eligible order exists)
            if (!await db.ReturnRequests.AnyAsync())
            {
                var eligibleOrder = await db.Orders
                    .AsNoTracking()
                    .Include(o => o.Customer)
                    .Where(o => (o.Status == OrderStatus.Delivered || o.Status == OrderStatus.Shipped) &&
                                o.Customer != null)
                    .OrderByDescending(o => o.CreatedAt)
                    .FirstOrDefaultAsync();

                if (eligibleOrder?.Customer != null)
                {
                    db.ReturnRequests.Add(new ReturnRequest
                    {
                        OrderId = eligibleOrder.Id,
                        UserId = eligibleOrder.Customer.UserId,
                        Reason = "Ordered wrong fitment",
                        Details = "Simulated demo RMA: ordered for sedan trim, need wagon variant instead.",
                        Status = ReturnDomainRules.Pending,
                        CreatedAt = DateTime.UtcNow.AddHours(-14)
                    });

                    await db.SaveChangesAsync();
                }
            }
        }
    }
}
