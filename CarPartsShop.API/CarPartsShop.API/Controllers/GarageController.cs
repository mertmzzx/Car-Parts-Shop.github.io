using System.Security.Claims;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Garage;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public class GarageController : ControllerBase
    {
        private readonly AppDbContext _db;

        public GarageController(AppDbContext db)
        {
            _db = db;
        }

        private static GarageVehicleDto Map(GarageVehicle v) => new()
        {
            Id = v.Id,
            Nickname = v.Nickname,
            Make = v.Make,
            Model = v.Model,
            Year = v.Year,
            Engine = v.Engine,
            Vin = v.Vin,
            IsDefault = v.IsDefault,
            CreatedAt = v.CreatedAt
        };

        [AllowAnonymous]
        [HttpGet("decode-vin")]
        public IActionResult DecodeVin([FromQuery] string? vin)
        {
            var result = VinDecoderService.Decode(vin);
            return Ok(result);
        }

        [AllowAnonymous]
        [HttpGet("maintenance-schedule")]
        public IActionResult GetMaintenanceSchedule(
            [FromQuery] int mileageKm = MaintenanceScheduleService.DefaultMileageKm,
            [FromQuery] string? make = null)
        {
            var result = MaintenanceScheduleService.BuildSchedule(mileageKm, make);
            return Ok(result);
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<GarageVehicleDto>>> GetMyVehicles(CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var items = await _db.GarageVehicles
                .AsNoTracking()
                .Where(v => v.UserId == userId)
                .OrderByDescending(v => v.IsDefault)
                .ThenByDescending(v => v.CreatedAt)
                .Select(v => new GarageVehicleDto
                {
                    Id = v.Id,
                    Nickname = v.Nickname,
                    Make = v.Make,
                    Model = v.Model,
                    Year = v.Year,
                    Engine = v.Engine,
                    Vin = v.Vin,
                    IsDefault = v.IsDefault,
                    CreatedAt = v.CreatedAt
                })
                .ToListAsync(ct);

            return Ok(items);
        }

        [HttpPost]
        public async Task<ActionResult<GarageVehicleDto>> CreateVehicle(
            [FromBody] UpsertGarageVehicleDto dto,
            CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var existing = await _db.GarageVehicles
                .Where(v => v.UserId == userId)
                .ToListAsync(ct);

            var shouldBeDefault = dto.IsDefault || existing.Count == 0;
            if (shouldBeDefault)
            {
                foreach (var v in existing)
                    v.IsDefault = false;
            }

            var vehicle = new GarageVehicle
            {
                UserId = userId,
                Nickname = dto.Nickname.Trim(),
                Make = dto.Make.Trim(),
                Model = dto.Model.Trim(),
                Year = dto.Year,
                Engine = string.IsNullOrWhiteSpace(dto.Engine) ? null : dto.Engine.Trim(),
                Vin = string.IsNullOrWhiteSpace(dto.Vin) ? null : dto.Vin.Trim().ToUpperInvariant(),
                IsDefault = shouldBeDefault,
                CreatedAt = DateTime.UtcNow
            };

            _db.GarageVehicles.Add(vehicle);
            await _db.SaveChangesAsync(ct);

            return StatusCode(StatusCodes.Status201Created, Map(vehicle));
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<GarageVehicleDto>> UpdateVehicle(
            int id,
            [FromBody] UpsertGarageVehicleDto dto,
            CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var vehicle = await _db.GarageVehicles.FirstOrDefaultAsync(v => v.Id == id, ct);
            if (vehicle == null || !GarageDomainRules.IsOwner(userId, vehicle.UserId))
                return NotFound();

            if (dto.IsDefault && !vehicle.IsDefault)
            {
                var others = await _db.GarageVehicles
                    .Where(v => v.UserId == userId && v.Id != id && v.IsDefault)
                    .ToListAsync(ct);
                foreach (var other in others)
                    other.IsDefault = false;
                vehicle.IsDefault = true;
            }

            vehicle.Nickname = dto.Nickname.Trim();
            vehicle.Make = dto.Make.Trim();
            vehicle.Model = dto.Model.Trim();
            vehicle.Year = dto.Year;
            vehicle.Engine = string.IsNullOrWhiteSpace(dto.Engine) ? null : dto.Engine.Trim();
            vehicle.Vin = string.IsNullOrWhiteSpace(dto.Vin) ? null : dto.Vin.Trim().ToUpperInvariant();

            await _db.SaveChangesAsync(ct);
            return Ok(Map(vehicle));
        }

        [HttpPatch("{id:int}/default")]
        public async Task<IActionResult> SetDefault(int id, CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var vehicles = await _db.GarageVehicles
                .Where(v => v.UserId == userId)
                .ToListAsync(ct);

            var target = vehicles.FirstOrDefault(v => v.Id == id);
            if (target == null)
                return NotFound();

            foreach (var v in vehicles)
                v.IsDefault = v.Id == id;

            await _db.SaveChangesAsync(ct);
            return Ok(Map(target));
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeleteVehicle(int id, CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var vehicles = await _db.GarageVehicles
                .Where(v => v.UserId == userId)
                .ToListAsync(ct);

            var target = vehicles.FirstOrDefault(v => v.Id == id);
            if (target == null)
                return NotFound();

            var wasDefault = target.IsDefault;
            _db.GarageVehicles.Remove(target);

            var remaining = vehicles.Where(v => v.Id != id).ToList();
            var replacementId = GarageDomainRules.PickReplacementDefaultId(wasDefault, remaining);
            if (replacementId.HasValue)
            {
                var nextDefault = remaining.First(v => v.Id == replacementId.Value);
                nextDefault.IsDefault = true;
            }

            await _db.SaveChangesAsync(ct);
            return NoContent();
        }

        private static VehicleServiceLogDto MapServiceLog(VehicleServiceLog log) => new()
        {
            Id = log.Id,
            VehicleId = log.VehicleId,
            ServiceDate = log.ServiceDate,
            MileageKm = log.MileageKm,
            Title = log.Title,
            Category = log.Category,
            CostEur = log.CostEur,
            Notes = log.Notes,
            CreatedAt = log.CreatedAt
        };

        [HttpGet("{vehicleId:int}/service-logs")]
        public async Task<IActionResult> GetServiceLogs(int vehicleId, CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var vehicleExists = await _db.GarageVehicles
                .AsNoTracking()
                .AnyAsync(v => v.Id == vehicleId && v.UserId == userId, ct);

            if (!vehicleExists)
                return NotFound(new { message = "Vehicle not found." });

            var logs = await _db.VehicleServiceLogs
                .AsNoTracking()
                .Where(l => l.VehicleId == vehicleId && l.UserId == userId)
                .OrderByDescending(l => l.ServiceDate)
                .ThenByDescending(l => l.Id)
                .ToListAsync(ct);

            var items = logs.Select(MapServiceLog).ToList();
            return Ok(new
            {
                totalCostEur = GarageDomainRules.ComputeTotalServiceCost(logs),
                totalRecords = items.Count,
                items
            });
        }

        [HttpPost("{vehicleId:int}/service-logs")]
        public async Task<IActionResult> CreateServiceLog(
            int vehicleId,
            [FromBody] CreateVehicleServiceLogDto dto,
            CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var vehicleExists = await _db.GarageVehicles
                .AsNoTracking()
                .AnyAsync(v => v.Id == vehicleId && v.UserId == userId, ct);

            if (!vehicleExists)
                return NotFound(new { message = "Vehicle not found." });

            if (dto.CostEur < 0)
                return BadRequest(new { message = "CostEur cannot be negative." });

            var serviceDate = dto.ServiceDate.HasValue
                ? (dto.ServiceDate.Value.Kind == DateTimeKind.Unspecified
                    ? DateTime.SpecifyKind(dto.ServiceDate.Value, DateTimeKind.Utc)
                    : dto.ServiceDate.Value.ToUniversalTime())
                : DateTime.UtcNow;

            var log = new VehicleServiceLog
            {
                VehicleId = vehicleId,
                UserId = userId,
                ServiceDate = serviceDate,
                MileageKm = dto.MileageKm,
                Title = dto.Title.Trim(),
                Category = string.IsNullOrWhiteSpace(dto.Category) ? null : dto.Category.Trim(),
                CostEur = Math.Round(dto.CostEur, 2, MidpointRounding.AwayFromZero),
                Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim(),
                CreatedAt = DateTime.UtcNow
            };

            _db.VehicleServiceLogs.Add(log);
            await _db.SaveChangesAsync(ct);

            return StatusCode(StatusCodes.Status201Created, MapServiceLog(log));
        }

        [HttpDelete("{vehicleId:int}/service-logs/{logId:int}")]
        public async Task<IActionResult> DeleteServiceLog(int vehicleId, int logId, CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var log = await _db.VehicleServiceLogs
                .FirstOrDefaultAsync(l => l.Id == logId && l.VehicleId == vehicleId, ct);

            if (log == null || !GarageDomainRules.IsOwner(userId, log.UserId))
                return NotFound();

            _db.VehicleServiceLogs.Remove(log);
            await _db.SaveChangesAsync(ct);

            return Ok(new { deleted = true, id = logId });
        }
    }
}
