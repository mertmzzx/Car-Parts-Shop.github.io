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
        public DbSet<ProductReview> ProductReviews => Set<ProductReview>();
        public DbSet<WishlistItem> WishlistItems => Set<WishlistItem>();
        public DbSet<PromoCode> PromoCodes => Set<PromoCode>();
        public DbSet<GarageVehicle> GarageVehicles => Set<GarageVehicle>();
        public DbSet<VehicleServiceLog> VehicleServiceLogs => Set<VehicleServiceLog>();
        public DbSet<PartBundle> PartBundles => Set<PartBundle>();
        public DbSet<PartBundleItem> PartBundleItems => Set<PartBundleItem>();
        public DbSet<StockAlert> StockAlerts => Set<StockAlert>();
        public DbSet<ReturnRequest> ReturnRequests => Set<ReturnRequest>();
        public DbSet<NewsletterSubscriber> NewsletterSubscribers => Set<NewsletterSubscriber>();
        public DbSet<ContactMessage> ContactMessages => Set<ContactMessage>();
        public DbSet<PartQuestion> PartQuestions => Set<PartQuestion>();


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
                e.Property(x => x.Brand).HasMaxLength(80);
                e.Property(x => x.OemNumber).HasMaxLength(80);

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
                e.Property(x => x.PromoCode).HasMaxLength(40);
                e.Property(x => x.DiscountAmount).HasColumnType("decimal(18,2)");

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

            // ProductReview
            modelBuilder.Entity<ProductReview>(e =>
            {
                e.Property(x => x.UserId).IsRequired();
                e.Property(x => x.AuthorName).IsRequired().HasMaxLength(120);
                e.Property(x => x.Title).IsRequired().HasMaxLength(120);
                e.Property(x => x.Comment).IsRequired().HasMaxLength(1500);
                e.Property(x => x.CreatedAt).IsRequired();

                e.HasIndex(x => new { x.PartId, x.UserId }).IsUnique();
                e.HasIndex(x => x.CreatedAt);

                e.HasOne(r => r.Part)
                    .WithMany(p => p.Reviews)
                    .HasForeignKey(r => r.PartId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // WishlistItem
            modelBuilder.Entity<WishlistItem>(e =>
            {
                e.Property(x => x.UserId).IsRequired();
                e.Property(x => x.CreatedAt).IsRequired();

                e.HasIndex(x => new { x.UserId, x.PartId }).IsUnique();
                e.HasIndex(x => x.CreatedAt);

                e.HasOne(w => w.Part)
                    .WithMany()
                    .HasForeignKey(w => w.PartId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // PromoCode
            modelBuilder.Entity<PromoCode>(e =>
            {
                e.Property(x => x.Code).IsRequired().HasMaxLength(40);
                e.Property(x => x.Description).HasMaxLength(200);
                e.Property(x => x.MinOrderAmount).HasColumnType("decimal(18,2)");
                e.HasIndex(x => x.Code).IsUnique();
                e.HasIndex(x => x.IsActive);
            });

            // GarageVehicle
            modelBuilder.Entity<GarageVehicle>(e =>
            {
                e.Property(x => x.UserId).IsRequired();
                e.Property(x => x.Nickname).IsRequired().HasMaxLength(80);
                e.Property(x => x.Make).IsRequired().HasMaxLength(80);
                e.Property(x => x.Model).IsRequired().HasMaxLength(100);
                e.Property(x => x.Engine).HasMaxLength(80);
                e.Property(x => x.Vin).HasMaxLength(17);
                e.HasIndex(x => x.UserId);
            });

            // VehicleServiceLog
            modelBuilder.Entity<VehicleServiceLog>(e =>
            {
                e.Property(x => x.UserId).IsRequired();
                e.Property(x => x.Title).IsRequired().HasMaxLength(120);
                e.Property(x => x.Category).HasMaxLength(60);
                e.Property(x => x.Notes).HasMaxLength(600);
                e.Property(x => x.CostEur).HasColumnType("decimal(18,2)");
                e.HasIndex(x => x.VehicleId);
                e.HasIndex(x => x.UserId);

                e.HasOne(s => s.Vehicle)
                    .WithMany()
                    .HasForeignKey(s => s.VehicleId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // PartBundle & PartBundleItem
            modelBuilder.Entity<PartBundle>(e =>
            {
                e.Property(x => x.Name).IsRequired().HasMaxLength(120);
                e.Property(x => x.Slug).IsRequired().HasMaxLength(120);
                e.Property(x => x.Description).HasMaxLength(500);
                e.Property(x => x.VehicleMake).HasMaxLength(80);
                e.Property(x => x.VehicleModel).HasMaxLength(100);
                e.HasIndex(x => x.Slug).IsUnique();
                e.HasIndex(x => x.IsActive);

                e.HasMany(b => b.Items)
                    .WithOne(i => i.Bundle!)
                    .HasForeignKey(i => i.BundleId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            modelBuilder.Entity<PartBundleItem>(e =>
            {
                e.HasOne(i => i.Part)
                    .WithMany()
                    .HasForeignKey(i => i.PartId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // StockAlert
            modelBuilder.Entity<StockAlert>(e =>
            {
                e.Property(x => x.Email).IsRequired().HasMaxLength(200);
                e.Property(x => x.CreatedAt).IsRequired();
                e.HasIndex(x => new { x.PartId, x.Email }).IsUnique();
                e.HasIndex(x => x.NotifiedAt);

                e.HasOne(s => s.Part)
                    .WithMany()
                    .HasForeignKey(s => s.PartId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // ReturnRequest
            modelBuilder.Entity<ReturnRequest>(e =>
            {
                e.Property(x => x.UserId).IsRequired();
                e.Property(x => x.Reason).IsRequired().HasMaxLength(100);
                e.Property(x => x.Details).HasMaxLength(1000);
                e.Property(x => x.Status).IsRequired().HasMaxLength(30);
                e.Property(x => x.AdminNote).HasMaxLength(500);
                e.Property(x => x.CreatedAt).IsRequired();

                e.HasIndex(x => x.OrderId);
                e.HasIndex(x => x.Status);
                e.HasIndex(x => x.UserId);

                e.HasOne(r => r.Order)
                    .WithMany()
                    .HasForeignKey(r => r.OrderId)
                    .OnDelete(DeleteBehavior.Cascade);
            });

            // NewsletterSubscriber
            modelBuilder.Entity<NewsletterSubscriber>(e =>
            {
                e.Property(x => x.Email).IsRequired().HasMaxLength(200);
                e.Property(x => x.SubscribedAt).IsRequired();
                e.HasIndex(x => x.Email).IsUnique();
            });

            // ContactMessage
            modelBuilder.Entity<ContactMessage>(e =>
            {
                e.Property(x => x.Name).IsRequired().HasMaxLength(120);
                e.Property(x => x.Email).IsRequired().HasMaxLength(200);
                e.Property(x => x.Subject).IsRequired().HasMaxLength(160);
                e.Property(x => x.Message).IsRequired().HasMaxLength(2000);
                e.Property(x => x.Status).IsRequired().HasMaxLength(20);
                e.Property(x => x.CreatedAt).IsRequired();
                e.HasIndex(x => x.Status);
                e.HasIndex(x => x.CreatedAt);
            });

            // PartQuestion
            modelBuilder.Entity<PartQuestion>(e =>
            {
                e.Property(x => x.AuthorName).IsRequired().HasMaxLength(100);
                e.Property(x => x.Question).IsRequired().HasMaxLength(600);
                e.Property(x => x.Answer).HasMaxLength(1000);
                e.Property(x => x.AnsweredBy).HasMaxLength(120);
                e.Property(x => x.CreatedAt).IsRequired();
                e.HasIndex(x => x.PartId);
                e.HasIndex(x => x.CreatedAt);

                e.HasOne(q => q.Part)
                    .WithMany()
                    .HasForeignKey(q => q.PartId)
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
