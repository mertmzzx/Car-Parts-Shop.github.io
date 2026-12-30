using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Xunit;

namespace CarPartsShop.API.Tests;

public class VehicleFilterTests
{
    private static List<Part> SampleParts() => new()
    {
        new Part { Id = 1, Name = "BMW Pad", Sku = "P1", VehicleMake = "BMW", VehicleModel = "3 Series", VehicleYearFrom = 2012, VehicleYearTo = 2019 },
        new Part { Id = 2, Name = "BMW Filter", Sku = "P2", VehicleMake = "BMW", VehicleModel = "5 Series", VehicleYearFrom = 2017, VehicleYearTo = 2023 },
        new Part { Id = 3, Name = "Audi Pad", Sku = "P3", VehicleMake = "Audi", VehicleModel = "A4", VehicleYearFrom = 2015, VehicleYearTo = 2022 },
        new Part { Id = 4, Name = "VW Belt", Sku = "P4", VehicleMake = "Volkswagen", VehicleModel = "Golf", VehicleYearFrom = 2013, VehicleYearTo = null },
        new Part { Id = 5, Name = "Universal Bulb", Sku = "P5", VehicleMake = null, VehicleModel = null, VehicleYearFrom = null, VehicleYearTo = null }
    };

    [Fact]
    public void FilterByMake_IsCaseInsensitiveAndExcludesUniversal()
    {
        var result = PartQueryHelper.ApplyVehicleFilter(SampleParts().AsQueryable(), "bmw", null, null).ToList();

        Assert.Equal(new[] { 1, 2 }, result.Select(p => p.Id));
    }

    [Fact]
    public void FilterByMakeAndModel_NarrowsMatches()
    {
        var result = PartQueryHelper.ApplyVehicleFilter(SampleParts().AsQueryable(), "BMW", "3 series", null).ToList();

        Assert.Equal(new[] { 1 }, result.Select(p => p.Id));
    }

    [Fact]
    public void FilterByYearOnly_IncludesMatchingRangesAndUniversalParts()
    {
        var result = PartQueryHelper.ApplyVehicleFilter(SampleParts().AsQueryable(), null, null, 2016).ToList();

        // BMW 3 Series (2012-2019), Audi A4 (2015-2022), VW Golf (2013+), Universal
        Assert.Equal(new[] { 1, 3, 4, 5 }, result.Select(p => p.Id));
    }

    [Fact]
    public void FilterByMakeAndYear_ExcludesUniversalAndOutOfRange()
    {
        var result = PartQueryHelper.ApplyVehicleFilter(SampleParts().AsQueryable(), "BMW", null, 2019).ToList();

        // Exact upper boundary 2019 for BMW 3 Series AND within 2017-2023 for BMW 5 Series
        Assert.Equal(new[] { 1, 2 }, result.Select(p => p.Id));
    }

    [Fact]
    public void FilterByOpenEndedYear_MatchesLaterYears()
    {
        var result = PartQueryHelper.ApplyVehicleFilter(SampleParts().AsQueryable(), "Volkswagen", "Golf", 2025).ToList();

        Assert.Equal(new[] { 4 }, result.Select(p => p.Id));
    }

    [Fact]
    public void FilterWithNoParams_ReturnsAllParts()
    {
        var result = PartQueryHelper.ApplyVehicleFilter(SampleParts().AsQueryable(), null, null, null).ToList();

        Assert.Equal(5, result.Count);
    }
}
