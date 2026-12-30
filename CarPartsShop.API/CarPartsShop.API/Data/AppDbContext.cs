using CarPartsShop.API.Models;
using CarPartsShop.API.Models.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Data
{
    public class AppDbContext : IdentityDbContext<AppUser, AppRole, string>
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

        public DbSet<Category> Categories => Set<Category>();
        public DbSet<Part> Parts => Set<Part>();
        public DbSet<Customer> Customers => Set<Customer>();   
        public DbSet<Order> Orders => Set<Order>();
        public DbSet<OrderItem> OrderItems => Set<OrderItem>();
        public DbSet<OrderStatusHistory> OrderStatusHistory => Set<OrderStatusHistory>();
        public DbSet<AdminLog> AdminLogs => Set<AdminLog>();
        public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();


        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            // IMPORTANT: keep Identity configuration
            base.OnModelCreating(modelBuilder);

            // Category
            modelBuilder.Entity<Category>(e =>
            {
                e.Property(x => x.Name).IsRequired().HasMaxLength(80);
                e.HasIndex(x => x.Name).IsUnique();
            });

            // Part
            modelBuilder.Entity<Part>(e =>
            {
                e.Property(x => x.Name).IsRequired().HasMaxLength(120);
                e.Property(x => x.Sku).IsRequired().HasMaxLength(64);
                e.HasIndex(x => x.Sku).IsUnique();
                e.HasIndex(x => x.CategoryId);
                e.HasIndex(x => x.VehicleMake);
                e.HasIndex(x => new { x.VehicleMake, x.VehicleModel });

                e.Property(x => x.ImageUrl).HasMaxLength(1024);
                e.Property(x => x.Price).HasColumnType("decimal(18,2)");

                e.Property(x => x.VehicleMake).HasMaxLength(80);
                e.Property(x => x.VehicleModel).HasMaxLength(100);

                // PostgreSQL system column xmin optimistic concurrency token
                e.Property<uint>("xmin").IsRowVersion();

                e.HasOne(p => p.Category)
                    .WithMany(c => c.Parts)
                    .HasForeignKey(p => p.CategoryId)
                    .OnDelete(DeleteBehavior.Restrict);
            });

            // Order
            modelBuilder.Entity<Order>(e =>
            {
                e.Property(x => x.Status)
                    .HasConversion<string>()           
                    .HasMaxLength(32);                 

                e.Property(x => x.Total).HasColumnType("decimal(18,2)");

                e.HasIndex(x => x.CreatedAt);
                e.HasIndex(x => x.Status);
                e.HasIndex(x => x.CustomerId);

                // PostgreSQL system column xmin optimistic concurrency token
                e.Property<uint>("xmin").IsRowVersion();

                e.HasMany(o => o.Items)
                    .WithOne(i => i.Order!)
                    .HasForeignKey(i => i.OrderId)
                    .OnDelete(DeleteBehavior.Cascade);

                e.HasOne(o => o.Customer)
                    .WithMany(c => c.Orders)
                    .HasForeignKey(o => o.CustomerId)
                    .OnDelete(DeleteBehavior.Restrict);
            });

            // AdminLog
            modelBuilder.Entity<AdminLog>(e =>
            {
                e.HasIndex(x => x.Timestamp);
            });

            // RefreshToken
            modelBuilder.Entity<RefreshToken>(e =>
            {
                e.Property(x => x.UserId).IsRequired();
                e.Property(x => x.TokenHash).IsRequired().HasMaxLength(64);
                e.Property(x => x.ReplacedByTokenHash).HasMaxLength(64);

                e.HasIndex(x => x.TokenHash).IsUnique();
                e.HasIndex(x => x.UserId);

                e.HasOne(x => x.User)
                    .WithMany()
                    .HasForeignKey(x => x.UserId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // OrderItem
            modelBuilder.Entity<OrderItem>(e =>
            {
                e.Property(x => x.UnitPrice).HasColumnType("decimal(18,2)");

                e.HasOne(i => i.Part)
                    .WithMany()
                    .HasForeignKey(i => i.PartId)
                    .OnDelete(DeleteBehavior.Restrict);
            });

            modelBuilder.Entity<Customer>()
                .HasOne(c => c.AppUser)
                .WithOne() 
                .HasForeignKey<Customer>(c => c.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            // OrderStatusHistory

            modelBuilder.Entity<OrderStatusHistory>(e =>
            {
                e.Property(x => x.Status).IsRequired().HasMaxLength(32);
                e.Property(x => x.ChangedAt).IsRequired();
                e.Property(x => x.Note).HasMaxLength(500);

                e.HasOne(h => h.Order)
                 .WithMany(o => o.StatusHistory)
                 .HasForeignKey(h => h.OrderId)
                 .OnDelete(DeleteBehavior.Cascade);
            });
        }
    }
}
