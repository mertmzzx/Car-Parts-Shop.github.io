using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using CarPartsShop.API.Controllers;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Garage;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave10FeatureTests
{
    private static AppDbContext CreateDb(string name)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(opts);
    }

    private static GarageController CreateController(AppDbContext db, string userId)
    {
        var controller = new GarageController(db);
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, userId)
                }, "TestAuth"))
            }
        };
        return controller;
    }

    [Fact]
    public void ServiceLogCost_SumsRoundedNonNegativeAmounts()
    {
        var logs = new[]
        {
            new VehicleServiceLog { CostEur = 75.50m },
            new VehicleServiceLog { CostEur = 140.255m },
            new VehicleServiceLog { CostEur = -10m }
        };

        Assert.Equal(215.76m, GarageDomainRules.ComputeTotalServiceCost(logs));
    }

    [Fact]
    public void ServiceLogValidation_EnforcesMileageTitleAndCost()
    {
        var valid = new CreateVehicleServiceLogDto
        {
            Title = "Oil & filter change",
            MileageKm = 60_000,
            CostEur = 79.90m,
            Category = "Filters"
        };
        Assert.True(Validator.TryValidateObject(valid, new ValidationContext(valid), new List<ValidationResult>(), true));

        var badMileage = new CreateVehicleServiceLogDto { Title = "Check", MileageKm = 3_000_000, CostEur = 20m };
        Assert.False(Validator.TryValidateObject(badMileage, new ValidationContext(badMileage), new List<ValidationResult>(), true));

        var badCost = new CreateVehicleServiceLogDto { Title = "Check", MileageKm = 10_000, CostEur = -5m };
        Assert.False(Validator.TryValidateObject(badCost, new ValidationContext(badCost), new List<ValidationResult>(), true));

        var missingTitle = new CreateVehicleServiceLogDto { Title = "", MileageKm = 10_000, CostEur = 10m };
        Assert.False(Validator.TryValidateObject(missingTitle, new ValidationContext(missingTitle), new List<ValidationResult>(), true));
    }

    [Fact]
    public async Task ServiceLogsController_EnforcesOwnershipScopingAndCrud()
    {
        await using var db = CreateDb(nameof(ServiceLogsController_EnforcesOwnershipScopingAndCrud));
        var v1 = new GarageVehicle { UserId = "owner-1", Nickname = "Daily", Make = "BMW", Model = "3 Series", Year = 2018 };
        db.GarageVehicles.Add(v1);
        await db.SaveChangesAsync();

        var ownerCtrl = CreateController(db, "owner-1");
        var otherCtrl = CreateController(db, "other-2");

        // Non-owner cannot list or create
        Assert.IsType<NotFoundObjectResult>(await otherCtrl.GetServiceLogs(v1.Id, CancellationToken.None));
        Assert.IsType<NotFoundObjectResult>(await otherCtrl.CreateServiceLog(v1.Id, new CreateVehicleServiceLogDto { Title = "Hack", MileageKm = 1000, CostEur = 1m }, CancellationToken.None));

        // Owner creates two logs
        var created1 = Assert.IsType<ObjectResult>(await ownerCtrl.CreateServiceLog(v1.Id, new CreateVehicleServiceLogDto
        {
            ServiceDate = new DateTime(2026, 10, 1, 0, 0, 0, DateTimeKind.Utc),
            MileageKm = 50_000,
            Title = "Oil change",
            Category = "Filters",
            CostEur = 75m
        }, CancellationToken.None));
        Assert.Equal(StatusCodes.Status201Created, created1.StatusCode);
        var dto1 = Assert.IsType<VehicleServiceLogDto>(created1.Value);

        var created2 = Assert.IsType<ObjectResult>(await ownerCtrl.CreateServiceLog(v1.Id, new CreateVehicleServiceLogDto
        {
            ServiceDate = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc),
            MileageKm = 55_000,
            Title = "Brake pads",
            Category = "Brakes",
            CostEur = 140.50m
        }, CancellationToken.None));
        Assert.Equal(StatusCodes.Status201Created, created2.StatusCode);

        // Non-owner cannot delete owner's log
        Assert.IsType<NotFoundResult>(await otherCtrl.DeleteServiceLog(v1.Id, dto1.Id, CancellationToken.None));

        // Owner lists newest ServiceDate first with accurate total
        var listRes = Assert.IsType<OkObjectResult>(await ownerCtrl.GetServiceLogs(v1.Id, CancellationToken.None));
        var totalCost = (decimal)listRes.Value!.GetType().GetProperty("totalCostEur")!.GetValue(listRes.Value)!;
        var totalRecords = (int)listRes.Value!.GetType().GetProperty("totalRecords")!.GetValue(listRes.Value)!;
        var items = (List<VehicleServiceLogDto>)listRes.Value!.GetType().GetProperty("items")!.GetValue(listRes.Value)!;

        Assert.Equal(215.50m, totalCost);
        Assert.Equal(2, totalRecords);
        Assert.Equal("Brake pads", items[0].Title);
        Assert.Equal("Oil change", items[1].Title);

        // Owner deletes first log
        Assert.IsType<OkObjectResult>(await ownerCtrl.DeleteServiceLog(v1.Id, dto1.Id, CancellationToken.None));
        Assert.Equal(1, await db.VehicleServiceLogs.CountAsync());
    }
}
