using System.Text.RegularExpressions;

namespace CarPartsShop.API.Services
{
    public sealed record VinDecodeResult(
        bool Valid,
        string Vin,
        string Wmi,
        string? Make,
        string? Model,
        int? Year,
        string? Engine,
        bool Simulated,
        string Message);

    public static partial class VinDecoderService
    {
        private sealed record MakeProfile(string Make, string[] Models, string[] Engines);

        private static readonly Dictionary<string, MakeProfile> WmiProfiles = new(StringComparer.Ordinal)
        {
            ["WBA"] = new("BMW", new[] { "3 Series", "5 Series", "X3" }, new[] { "2.0L Turbo I4", "3.0L Turbo I6" }),
            ["WBS"] = new("BMW", new[] { "3 Series M", "M3", "M4" }, new[] { "3.0L TwinPower Turbo I6" }),
            ["WBY"] = new("BMW", new[] { "i3", "i4", "iX3" }, new[] { "Electric Drive" }),
            ["WAU"] = new("Audi", new[] { "A4", "A3", "Q5" }, new[] { "2.0L TFSI", "2.0L TDI" }),
            ["WUA"] = new("Audi", new[] { "RS4", "RS6", "S4" }, new[] { "2.9L V6 TFSI", "3.0L V6 TFSI" }),
            ["WDB"] = new("Mercedes-Benz", new[] { "C-Class", "E-Class", "S-Class" }, new[] { "2.0L Turbo I4", "3.0L I6 Mild Hybrid" }),
            ["WDD"] = new("Mercedes-Benz", new[] { "C-Class", "A-Class", "CLA" }, new[] { "2.0L Turbo I4", "1.3L Turbo I4" }),
            ["W1K"] = new("Mercedes-Benz", new[] { "C-Class", "E-Class", "GLC" }, new[] { "2.0L EQ Boost", "2.0L Diesel" }),
            ["WVW"] = new("Volkswagen", new[] { "Golf", "Passat", "Tiguan" }, new[] { "1.5L TSI", "2.0L TSI", "2.0L TDI" }),
            ["WV1"] = new("Volkswagen", new[] { "Transporter", "Caddy" }, new[] { "2.0L TDI" }),
            ["3VW"] = new("Volkswagen", new[] { "Golf", "Jetta", "GTI" }, new[] { "2.0L TSI", "1.4L TSI" }),
            ["JTD"] = new("Toyota", new[] { "Corolla", "Prius", "Yaris" }, new[] { "1.8L Hybrid", "2.0L Dynamic Force" }),
            ["JTM"] = new("Toyota", new[] { "RAV4", "Highlander" }, new[] { "2.5L Hybrid", "2.5L I4" }),
            ["JTK"] = new("Toyota", new[] { "Corolla", "C-HR" }, new[] { "1.8L Hybrid", "1.2L Turbo" }),
            ["NMT"] = new("Toyota", new[] { "Corolla", "C-HR" }, new[] { "1.8L Hybrid", "1.6L Valvematic" }),
            ["WF0"] = new("Ford", new[] { "Focus", "Fiesta", "Kuga" }, new[] { "1.5L EcoBoost", "2.0L EcoBlue" }),
            ["1FA"] = new("Ford", new[] { "Mustang", "Focus" }, new[] { "2.3L EcoBoost", "5.0L V8" }),
            ["VF1"] = new("Renault", new[] { "Megane", "Clio", "Captur" }, new[] { "1.3L TCe", "1.5L dCi" }),
            ["ZFA"] = new("Fiat", new[] { "500", "Tipo", "Panda" }, new[] { "1.2L Fire I4", "1.0L Hybrid" })
        };

        private static readonly Dictionary<char, int> ModelYearMap = new()
        {
            ['A'] = 2010, ['B'] = 2011, ['C'] = 2012, ['D'] = 2013, ['E'] = 2014,
            ['F'] = 2015, ['G'] = 2016, ['H'] = 2017, ['J'] = 2018, ['K'] = 2019,
            ['L'] = 2020, ['M'] = 2021, ['N'] = 2022, ['P'] = 2023, ['R'] = 2024,
            ['S'] = 2025, ['T'] = 2026
        };

        public static VinDecodeResult Decode(string? rawVin)
        {
            var vin = string.IsNullOrWhiteSpace(rawVin) ? string.Empty : rawVin.Trim().ToUpperInvariant();

            if (vin.Length != 17)
            {
                return new VinDecodeResult(
                    false, vin, string.Empty, null, null, null, null, true,
                    "VIN must be exactly 17 characters long.");
            }

            if (!ValidVinCharsRegex().IsMatch(vin))
            {
                return new VinDecodeResult(
                    false, vin, string.Empty, null, null, null, null, true,
                    "VIN contains invalid characters (letters I, O, and Q are not allowed).");
            }

            var wmi = vin[..3];
            var yearChar = vin[9];
            int? year = ModelYearMap.TryGetValue(yearChar, out var mappedYear) ? mappedYear : null;

            if (!WmiProfiles.TryGetValue(wmi, out var profile))
            {
                return new VinDecodeResult(
                    true, vin, wmi, null, null, year, null, true,
                    "VIN format is valid, but this manufacturer prefix is not in the demo decoder table.");
            }

            // Deterministic pick based on VDS section (chars 4-9) so identical VINs always decode consistently
            var seed = 0;
            for (var i = 3; i < 9; i++)
                seed += vin[i];

            var model = profile.Models[seed % profile.Models.Length];
            var engine = profile.Engines[(seed / 3) % profile.Engines.Length];

            return new VinDecodeResult(
                true,
                vin,
                wmi,
                profile.Make,
                model,
                year,
                engine,
                true,
                "Decoded using simulated demo VIN lookup.");
        }

        [GeneratedRegex("^[A-HJ-NPR-Z0-9]{17}$")]
        private static partial Regex ValidVinCharsRegex();
    }
}
