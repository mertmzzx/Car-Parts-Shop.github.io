using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace CarPartsShop.API.Migrations
{
    /// <inheritdoc />
    public partial class Wave3_Garage_Bundles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "GarageVehicles",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserId = table.Column<string>(type: "text", nullable: false),
                    Nickname = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Make = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Model = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Year = table.Column<int>(type: "integer", nullable: false),
                    Engine = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    Vin = table.Column<string>(type: "character varying(17)", maxLength: 17, nullable: true),
                    IsDefault = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GarageVehicles", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PartBundles",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Slug = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    DiscountPercent = table.Column<int>(type: "integer", nullable: false),
                    VehicleMake = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    VehicleModel = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    VehicleYearFrom = table.Column<int>(type: "integer", nullable: true),
                    VehicleYearTo = table.Column<int>(type: "integer", nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PartBundles", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PartBundleItems",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    BundleId = table.Column<int>(type: "integer", nullable: false),
                    PartId = table.Column<int>(type: "integer", nullable: false),
                    Quantity = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PartBundleItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PartBundleItems_PartBundles_BundleId",
                        column: x => x.BundleId,
                        principalTable: "PartBundles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_PartBundleItems_Parts_PartId",
                        column: x => x.PartId,
                        principalTable: "Parts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_GarageVehicles_UserId",
                table: "GarageVehicles",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_PartBundleItems_BundleId",
                table: "PartBundleItems",
                column: "BundleId");

            migrationBuilder.CreateIndex(
                name: "IX_PartBundleItems_PartId",
                table: "PartBundleItems",
                column: "PartId");

            migrationBuilder.CreateIndex(
                name: "IX_PartBundles_IsActive",
                table: "PartBundles",
                column: "IsActive");

            migrationBuilder.CreateIndex(
                name: "IX_PartBundles_Slug",
                table: "PartBundles",
                column: "Slug",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "GarageVehicles");

            migrationBuilder.DropTable(
                name: "PartBundleItems");

            migrationBuilder.DropTable(
                name: "PartBundles");
        }
    }
}
