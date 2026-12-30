using CarPartsShop.API.Models;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Data.Seed
{
    /// <summary>
    /// Idempotent MegaParts / BestAuto-style European automotive catalog seeder.
    /// Adds 4 additional categories (for 10 total) and 130+ authentic OE-spec parts
    /// spanning 12 popular makes, 48 model generations, and universal consumables.
    /// Never deletes or modifies existing categories, parts, orders, or user records.
    /// </summary>
    public static class RealCatalogSeeder
    {
        private sealed record CategorySeed(string Name, string Description);

        private sealed record PartSeed(
            string Sku,
            string Name,
            string Description,
            string Category,
            string Brand,
            string OemNumber,
            decimal Price,
            int Stock,
            int WarrantyMonths,
            string? Make,
            string? Model,
            int? YearFrom,
            int? YearTo);

        private static readonly CategorySeed[] CategorySeeds =
        [
            new("Brakes", "Brake pads, vented discs, calipers, wear sensors, and hydraulic components"),
            new("Engine", "Timing kits, oil pumps, ignition coils, gaskets, valves, and engine mounts"),
            new("Suspension", "Shock absorbers, coil springs, control arms, wheel bearings, and stabilizer links"),
            new("Filters", "Oil, air, cabin carbon, and fuel filters for diesel and petrol engines"),
            new("Electrical", "Alternators, starter motors, batteries, sensors, and ignition modules"),
            new("Lighting", "Headlight assemblies, xenon/LED/halogen bulbs, fog lamps, and tail lights"),
            new("Cooling & AC", "Radiators, water pumps, thermostats, A/C compressors, condensers"),
            new("Exhaust", "Catalytic converters, EGR valves, DPF sensors, mufflers, lambda probes"),
            new("Body & Mirrors", "Side mirrors, bumpers, grilles, door handles, hood struts"),
            new("Wipers & Consumables", "Wiper blades, washer pumps, drive belts, brake fluid, coolant")
        ];

        private static readonly PartSeed[] CatalogParts =
        [
            // =========================================================================
            // BMW (7 generations: E46, E90/E91, F30, E60, F10, X3 F25, X5 E70)
            // =========================================================================

            // BMW 3 Series (E46) 1998-2005
            new("BMW-E46-BRK-01", "Front Brake Disc Pair 300mm Coated",
                "High-carbon UV-coated vented front brake discs for BMW E46 318i/320d/325i. Reduces brake fade and prevents hub corrosion.",
                "Brakes", "ATE", "34116757746", 94.50m, 26, 24, "BMW", "3 Series (E46)", 1998, 2005),
            new("BMW-E46-SUS-01", "Front Lower Control Arm Kit with Hydrolager",
                "Reinforced aluminium wishbone with pre-pressed hydraulic bushing for crisp E46 steering feel and extended service life.",
                "Suspension", "Lemförder", "31126777851", 168.00m, 14, 24, "BMW", "3 Series (E46)", 1998, 2005),
            new("BMW-E46-COOL-01", "Engine Coolant Expansion Tank with Level Sensor",
                "OEM-spec pressurized expansion tank replacement preventing common E46 hairline cracking and coolant leaks.",
                "Cooling & AC", "Febi Bilstein", "17117573781", 49.90m, 34, 24, "BMW", "3 Series (E46)", 1998, 2005),

            // BMW 3 Series (E90/E91) 2005-2012 — multi-category showcase (7 categories)
            new("BMW-E90-BRK-01", "Front Ceramic Brake Pad Set with Wear Sensor",
                "Low-dust ceramic front axle brake pads delivering quiet urban braking and strong high-speed bite for BMW E90/E91 sedans and touring models.",
                "Brakes", "Brembo", "34116780711", 64.90m, 42, 24, "BMW", "3 Series (E90/E91)", 2005, 2012),
            new("BMW-E90-ENG-01", "Oil Filter Housing Gasket & Cooler Seal Kit",
                "Viton-grade elastomer seal set engineered for N47/N52 engines to stop external oil seepage around the filter housing.",
                "Engine", "Mahle", "11428637821", 26.50m, 55, 24, "BMW", "3 Series (E90/E91)", 2005, 2012),
            new("BMW-E90-SUS-01", "Front Gas-Charged Shock Absorber (Twin-Tube)",
                "Direct-fit front strut damper tuned for standard E90/E91 suspension geometry, restoring composure over uneven tarmac.",
                "Suspension", "Bilstein", "31316771177", 104.00m, 18, 36, "BMW", "3 Series (E90/E91)", 2005, 2012),
            new("BMW-E90-COOL-01", "Electric Water Pump & Thermostat Assembly",
                "Complete electric coolant pump kit with mounting bolts for N52/N54 petrol engines. Recommended preventive replacement at 120,000 km.",
                "Cooling & AC", "Pierburg", "11517586925", 319.00m, 6, 24, "BMW", "3 Series (E90/E91)", 2005, 2012), // low stock
            new("BMW-E90-EXH-01", "DPF Differential Pressure Sensor",
                "Precision exhaust backpressure transducer for BMW N47 320d/318d diesel particulate filter regeneration monitoring.",
                "Exhaust", "Bosch", "13627805152", 52.80m, 29, 24, "BMW", "3 Series (E90/E91)", 2005, 2012),
            new("BMW-E90-BDY-01", "Heated Wing Mirror Glass (Left, Aspherical)",
                "Wide-angle anti-dazzle heated mirror glass with clip-on backing plate for pre-LCI and LCI E90/E91 side mirrors.",
                "Body & Mirrors", "Magneti Marelli", "51167145267", 28.90m, 38, 12, "BMW", "3 Series (E90/E91)", 2005, 2012),
            new("BMW-E90-LGT-01", "Angel Eyes LED Halo Ring Marker Bulb Set",
                "Error-free 6000K CANBUS LED halo markers upgrading factory halogen rings on BMW E90/E91 headlights.",
                "Lighting", "Osram", "63117161444", 39.90m, 47, 24, "BMW", "3 Series (E90/E91)", 2005, 2012),

            // BMW 3 Series (F30) 2012-2019 — multi-category showcase (6 categories)
            new("BMW-F30-BRK-01", "Rear Vented Brake Disc Set 300mm",
                "OE-balanced high-carbon rear brake rotors engineered for BMW F30 320i/320d/328i standard braking systems.",
                "Brakes", "Textar", "34216792227", 88.00m, 31, 24, "BMW", "3 Series (F30)", 2012, 2019),
            new("BMW-F30-FLT-01", "Activated Carbon Cabin Air Filter",
                "Dual-layer micro-fleece and activated charcoal cabin filter trapping PM2.5 particulates, pollen, and exhaust odors.",
                "Filters", "Mann-Filter", "64119237555", 29.40m, 64, 12, "BMW", "3 Series (F30)", 2012, 2019),
            new("BMW-F30-ELE-01", "ABS Wheel Speed Sensor (Front Axle)",
                "Inductive wheel speed sender compatible with DSC traction control and tire pressure monitoring on F30 chassis.",
                "Electrical", "ATE", "34526791223", 41.50m, 27, 24, "BMW", "3 Series (F30)", 2012, 2019),
            new("BMW-F30-COOL-01", "A/C Condenser with Integrated Receiver Drier",
                "Brazed aluminium parallel-flow condenser with protective anti-corrosion coating for rapid cabin cooling.",
                "Cooling & AC", "Nissens", "64539229021", 129.00m, 15, 24, "BMW", "3 Series (F30)", 2012, 2019),
            new("BMW-F30-LGT-01", "D1S Xenarc Cool Blue Intense Xenon Bulb",
                "ECE-approved HID D1S burner producing crisp 6200K daylight illumination for BMW F30 Bi-Xenon projectors.",
                "Lighting", "Osram", "63217217509", 74.90m, 22, 36, "BMW", "3 Series (F30)", 2012, 2019),
            new("BMW-F30-BDY-01", "Front Hood Gas Strut Set (Pair)",
                "Nitrogen-charged bonnet lift supports engineered for smooth, controlled opening and secure hold in cold weather.",
                "Body & Mirrors", "Febi Bilstein", "51237239233", 36.00m, 41, 24, "BMW", "3 Series (F30)", 2012, 2019),

            // BMW 5 Series (E60) 2003-2010
            new("BMW-E60-SUS-01", "Rear Air Suspension Spring Bag (Touring E61/E60)",
                "OEM-spec multi-ply rubber air bellows restoring self-leveling rear ride height and load stability.",
                "Suspension", "Monroe", "37126765602", 149.00m, 13, 24, "BMW", "5 Series (E60)", 2003, 2010),
            new("BMW-E60-EXH-01", "Pre-Cat Wideband Lambda Oxygen Sensor",
                "5-wire LSU broadband O2 sensor ensuring precise air-fuel ratio regulation on M54/N52/N47 engines.",
                "Exhaust", "Bosch", "11787530282", 108.50m, 17, 24, "BMW", "5 Series (E60)", 2003, 2010),
            new("BMW-E60-ELE-01", "IBS Intelligent Battery Sensor Negative Cable",
                "Factory-calibrated battery management sensor monitoring state of charge and alternator load on BMW E60.",
                "Electrical", "Hella", "12427603567", 144.00m, 5, 24, "BMW", "5 Series (E60)", 2003, 2010), // low stock

            // BMW 5 Series (F10) 2010-2017
            new("BMW-F10-BRK-01", "Front Brake Disc 330x24mm High-Carbon",
                "Two-piece thermal stability cast rotor engineered for heavy F10 executive sedans with consistent wet-weather stopping.",
                "Brakes", "Brembo", "34116794429", 118.00m, 19, 24, "BMW", "5 Series (F10)", 2010, 2017),
            new("BMW-F10-COOL-01", "Engine Radiator Aluminium Core",
                "High-efficiency brazed radiator built to OEM mounting tolerances for BMW F10 520d/525d/530d cooling circuits.",
                "Cooling & AC", "Nissens", "17118574005", 174.00m, 12, 24, "BMW", "5 Series (F10)", 2010, 2017),

            // BMW X3 (F25) 2010-2017
            new("BMW-F25-FLT-01", "Engine Air Filter Panel (N47 / B47 Diesel)",
                "Flame-retardant pleated paper air intake element optimized for turbocharger protection and low pressure drop.",
                "Filters", "Mahle", "13717811026", 24.90m, 44, 12, "BMW", "X3 (F25)", 2010, 2017),
            new("BMW-F25-BDY-01", "Gloss Black Double-Slat Kidney Grille Set",
                "ABS UV-stabilized replacement front grilles fitting all BMW X3 F25 pre-LCI and LCI bumpers without modification.",
                "Body & Mirrors", "Magneti Marelli", "51117210881", 68.00m, 16, 24, "BMW", "X3 (F25)", 2010, 2017),

            // BMW X5 (E70) 2007-2013
            new("BMW-E70-ENG-01", "Heavy-Duty Dual-Mass Crankshaft Vibration Damper",
                "Elastomer-damped harmonic balancer absorbing torsional diesel vibrations on M57/N57 3.0d X5 engines.",
                "Engine", "ContiTech", "11238511371", 264.00m, 0, 24, "BMW", "X5 (E70)", 2007, 2013), // OUT OF STOCK #1
            new("BMW-E70-WIP-01", "Front Aero Wiper Blade Set (600/500mm)",
                "Dual-material graphite-coated flat wiper blades giving streak-free wiping across the steep E70 windscreen.",
                "Wipers & Consumables", "Bosch", "61610427668", 29.90m, 53, 12, "BMW", "X5 (E70)", 2007, 2013),

            // =========================================================================
            // MERCEDES-BENZ (5 generations: W203, W204, W205, W211, W212)
            // =========================================================================

            // Mercedes-Benz C-Class (W203) 2000-2007
            new("MB-W203-SUS-01", "Front Upper Thrust Arm (Left) with Ball Joint",
                "Forged aluminium control arm with vulcanized rubber bushing restoring W203 steering precision and eliminating clunks.",
                "Suspension", "TRW", "A2033301611", 72.50m, 23, 24, "Mercedes-Benz", "C-Class (W203)", 2000, 2007),
            new("MB-W203-ELE-01", "Mass Air Flow (MAF) Sensor Assembly",
                "Hot-film intake airflow meter restoring smooth idling and fuel economy on M271 Kompressor and OM646 engines.",
                "Electrical", "Pierburg", "A2710940248", 112.00m, 14, 24, "Mercedes-Benz", "C-Class (W203)", 2000, 2007),

            // Mercedes-Benz C-Class (W204) 2007-2014 — multi-category showcase (6 categories)
            new("MB-W204-BRK-01", "Front Brake Disc & Pad Service Pair 295mm",
                "Matched coated vented brake rotors for Mercedes W204 C180/C200/C220 CDI offering silent, vibration-free deceleration.",
                "Brakes", "ATE", "A2044210712", 109.00m, 28, 24, "Mercedes-Benz", "C-Class (W204)", 2007, 2014),
            new("MB-W204-SUS-01", "Front Stabilizer Anti-Roll Bar Link",
                "Heavy-duty zinc-nickel coated drop link with PTFE-lined ball sockets engineered for European cobblestone roads.",
                "Suspension", "Lemförder", "A2043203789", 29.50m, 48, 24, "Mercedes-Benz", "C-Class (W204)", 2007, 2014),
            new("MB-W204-ELE-01", "150A Remanufactured Alternator with Freewheel Pulley",
                "OE-spec charging generator with integrated voltage regulator and overrunning clutch pulley for W204 OM651/M271 models.",
                "Electrical", "Valeo", "A0131545602", 248.00m, 12, 24, "Mercedes-Benz", "C-Class (W204)", 2007, 2014),
            new("MB-W204-COOL-01", "Thermostat Housing Assembly (92°C Opening)",
                "Complete thermostat unit with integrated temperature sender and molded Viton gasket for M271/OM651 engines.",
                "Cooling & AC", "Mahle", "A2712000315", 58.90m, 33, 24, "Mercedes-Benz", "C-Class (W204)", 2007, 2014),
            new("MB-W204-EXH-01", "EGR Exhaust Gas Recirculation Valve (OM651)",
                "Precision electric EGR actuator with stainless valve seat curbing soot buildup and restoring low-end torque.",
                "Exhaust", "Pierburg", "A6511400660", 184.00m, 4, 24, "Mercedes-Benz", "C-Class (W204)", 2007, 2014), // low stock
            new("MB-W204-BDY-01", "Complete Heated Folding Side Mirror (Right)",
                "Power-adjustable primed mirror assembly with integrated LED turn signal blinker ready for body-color painting.",
                "Body & Mirrors", "Magneti Marelli", "A2048100676", 159.00m, 15, 24, "Mercedes-Benz", "C-Class (W204)", 2007, 2014),

            // Mercedes-Benz C-Class (W205) 2014-2021
            new("MB-W205-FLT-01", "Engine Oil Filter Cartridge with O-Rings",
                "Synthetic-blend long-life filter element designed for Mercedes 229.52 extended oil drain intervals.",
                "Filters", "Mann-Filter", "A6511800109", 14.90m, 78, 12, "Mercedes-Benz", "C-Class (W205)", 2014, 2021),
            new("MB-W205-LGT-01", "LED Tail Light Assembly (Left Outer)",
                "Full LED fiber-optic rear lamp unit providing rapid illumination response and exact OEM sealing against moisture.",
                "Lighting", "Hella", "A2059060357", 214.00m, 12, 24, "Mercedes-Benz", "C-Class (W205)", 2014, 2021),
            new("MB-W205-WIP-01", "Flat Wiper Blade Kit (550/550mm)",
                "Aerodynamic frameless twin blade set featuring wear indicator strip and exact Mercedes pinch-tab adapter.",
                "Wipers & Consumables", "Valeo", "A2058205700", 31.90m, 49, 12, "Mercedes-Benz", "C-Class (W205)", 2014, 2021),

            // Mercedes-Benz E-Class (W211) 2002-2009
            new("MB-W211-BRK-01", "Front Brake Pad Set (4-Piston Caliper)",
                "High-thermal-capacity semi-metallic pads formulated for W211 E270/E320 CDI heavy motorway cruising.",
                "Brakes", "Textar", "A0044200320", 67.50m, 25, 24, "Mercedes-Benz", "E-Class (W211)", 2002, 2009),
            new("MB-W211-COOL-01", "A/C Compressor 7SEU17C with Magnetic Clutch",
                "Pre-oiled PAG46 OEM-spec variable displacement compressor for dual-zone Thermatic/Thermotronic climate systems.",
                "Cooling & AC", "Denso", "A0012301411", 349.00m, 7, 24, "Mercedes-Benz", "E-Class (W211)", 2002, 2009), // low stock

            // Mercedes-Benz E-Class (W212) 2009-2016
            new("MB-W212-ENG-01", "Hydraulic Engine Mount Set (Left & Right)",
                "Fluid-filled vibration isolating mounts eliminating cabin drone and gearshift shudder on E220/E250/E350 models.",
                "Engine", "Lemförder", "A2042402017", 178.00m, 16, 24, "Mercedes-Benz", "E-Class (W212)", 2009, 2016),
            new("MB-W212-EXH-01", "Rear Exhaust Muffler Clamp & Hanger Kit",
                "Stainless steel 304 band clamp and high-temp EPDM rubber isolator bushings preventing exhaust rattle.",
                "Exhaust", "Walker", "A2124900441", 34.50m, 44, 24, "Mercedes-Benz", "E-Class (W212)", 2009, 2016),

            // =========================================================================
            // AUDI (8 generations: A3 8P, A3 8V, A4 B7, A4 B8, A4 B9, A6 C6, A6 C7, Q5 8R)
            // =========================================================================

            // Audi A3 (8P) 2003-2012
            new("AUD-8P-BRK-01", "Front Brake Pad Set 288mm with Sensor Cable",
                "Low-noise ECE R90 certified pads for Audi A3 8P 1.9/2.0 TDI and 1.4/1.8 TFSI with integrated wear lead.",
                "Brakes", "TRW", "1K0698151A", 42.90m, 46, 24, "Audi", "A3 (8P)", 2003, 2012),
            new("AUD-8P-ENG-01", "Timing Belt & Water Pump Service Kit (2.0 TDI)",
                "Complete ContiTech belt, INA tensioner/idler rollers, and metal-impeller water pump for scheduled 120,000 km service.",
                "Engine", "INA", "03G198119A", 189.00m, 18, 36, "Audi", "A3 (8P)", 2003, 2012),

            // Audi A3 (8V) 2012-2020
            new("AUD-8V-FLT-01", "Fuel Filter Element (MQB 1.6/2.0 TDI)",
                "Multi-layer synthetic diesel water-separating cartridge safeguarding high-pressure common-rail injectors.",
                "Filters", "Bosch", "5Q0127177B", 23.50m, 58, 12, "Audi", "A3 (8V)", 2012, 2020),
            new("AUD-8V-WIP-01", "Rear Window Wiper Blade & Arm Kit",
                "Complete factory-contour rear wiper arm with graphite-edged rubber blade for Sportback hatchbacks.",
                "Wipers & Consumables", "Bosch", "8V4955407", 24.90m, 39, 12, "Audi", "A3 (8V)", 2012, 2020),

            // Audi A4 (B7) 2004-2008
            new("AUD-B7-SUS-01", "Front Multi-Link Control Arm Kit (8-Piece)",
                "Complete forged aluminium upper and lower link kit with hardware bolts solving notorious B7 knock and tire wear.",
                "Suspension", "Febi Bilstein", "8E0498998S1", 289.00m, 12, 24, "Audi", "A4 (B7)", 2004, 2008),
            new("AUD-B7-LGT-01", "Bi-Xenon Front Fog Lamp Assembly (Right)",
                "Clear polycarbonate lens fog light housing with H11 socket and weather-tight breather seal.",
                "Lighting", "Hella", "8E0941700C", 54.00m, 21, 24, "Audi", "A4 (B7)", 2004, 2008),

            // Audi A4 (B8) 2008-2015 — multi-category showcase (6 categories)
            new("AUD-B8-BRK-01", "Front Vented Brake Disc Pair 314mm",
                "High-carbon anti-corrosion coated rotors offering crisp modulation for Audi A4 B8 2.0 TDI and 2.0 TFSI.",
                "Brakes", "Brembo", "8K0615301B", 104.50m, 30, 24, "Audi", "A4 (B8)", 2008, 2015),
            new("AUD-B8-SUS-01", "Front Wheel Hub Bearing Kit (4-Bolt Flange)",
                "Pre-greased sealed double-row angular contact bearing complete with stretch bolts and dust cap.",
                "Suspension", "SKF", "8K0407607", 89.90m, 24, 36, "Audi", "A4 (B8)", 2008, 2015),
            new("AUD-B8-ENG-01", "Dual-Mass Flywheel (2.0 TDI 6-Speed Manual)",
                "OEM-calibrated DMF damping crank oscillations and ensuring smooth clutch engagement under turbo torque.",
                "Engine", "LuK", "0B1105266AG", 449.00m, 0, 24, "Audi", "A4 (B8)", 2008, 2015), // OUT OF STOCK #2
            new("AUD-B8-EXH-01", "Exhaust Gas Temperature Sensor (Before DPF)",
                "Inconel-sheathed NTC thermistor reading up to 900°C to protect turbocharger and particulate filter.",
                "Exhaust", "Bosch", "03L906088EG", 76.00m, 20, 24, "Audi", "A4 (B8)", 2008, 2015),
            new("AUD-B8-COOL-01", "Mechanical Water Pump with Metal Impeller",
                "Upgraded cast impeller pump with gasket ring preventing premature plastic fin failure on EA189/EA888 engines.",
                "Cooling & AC", "Gates", "03L121011G", 61.50m, 32, 24, "Audi", "A4 (B8)", 2008, 2015),
            new("AUD-B8-BDY-01", "Exterior Door Handle (Front Left, Primed)",
                "OEM-profile door pull handle compatible with Keyless Entry sensor harness on A4 B8 sedans and Avant.",
                "Body & Mirrors", "Febi Bilstein", "8T0837205A", 38.90m, 28, 24, "Audi", "A4 (B8)", 2008, 2015),

            // Audi A4 (B9) 2015-2022
            new("AUD-B9-FLT-01", "Fine Dust & Allergen Cabin Filter",
                "Anti-bacterial polyphenol cabin filter capturing ultrafine particulates, NOx, and urban exhaust smells.",
                "Filters", "Mann-Filter", "8W0819439A", 27.50m, 51, 12, "Audi", "A4 (B9)", 2015, 2022),
            new("AUD-B9-ELE-01", "Red-Top Ignition Coil Pack (2.0 TFSI EA888)",
                "High-energy pencil coil restoring misfire-free combustion and crisp throttle response across the rev range.",
                "Electrical", "NGK", "06H905110G", 34.90m, 62, 24, "Audi", "A4 (B9)", 2015, 2022),

            // Audi A6 (C6) 2004-2011
            new("AUD-C6-ENG-01", "Glow Plug Set (6-Piece, 3.0 TDI V6)",
                "Quick-start ceramic-tipped heater plugs guaranteeing effortless cold starts down to -25°C.",
                "Engine", "Denso", "059963319F", 84.00m, 19, 24, "Audi", "A6 (C6)", 2004, 2011),
            new("AUD-C6-BDY-01", "Front Bumper Center Radiator Grille (Chrome Frame)",
                "Direct-fit singleframe grille assembly restoring factory front fascia appearance on C6 sedans and Avant.",
                "Body & Mirrors", "Magneti Marelli", "4F0853651A", 124.00m, 8, 24, "Audi", "A6 (C6)", 2004, 2011), // low stock

            // Audi A6 (C7) 2011-2018
            new("AUD-C7-BRK-01", "Rear Electric Parking Brake Pad Set",
                "Low-dust semi-metallic rear pads calibrated for EPB automatic caliper actuation and smooth hill-hold release.",
                "Brakes", "ATE", "4G0698451A", 56.90m, 34, 24, "Audi", "A6 (C7)", 2011, 2018),
            new("AUD-C7-COOL-01", "Radiator Cooling Fan Dual Shroud Assembly",
                "Brushless 600W/400W PWM fan pack engineered for high ambient summer traffic and towing reliability.",
                "Cooling & AC", "Valeo", "4G0121207A", 239.00m, 12, 24, "Audi", "A6 (C7)", 2011, 2018),

            // Audi Q5 (8R) 2008-2017
            new("AUD-Q5-SUS-01", "Rear Coil Spring Heavy-Duty (Standard Chassis)",
                "Shot-peened powder-coated helical spring matching OEM spring rate for Q5 SUVs carrying full luggage loads.",
                "Suspension", "Sachs", "8R0511115BH", 78.50m, 22, 24, "Audi", "Q5 (8R)", 2008, 2017),
            new("AUD-Q5-EXH-01", "Direct-Fit Catalytic Converter Flex Pipe",
                "Stainless-braided flex section reducing drivetrain vibration transmitted into the Q5 exhaust line.",
                "Exhaust", "Walker", "8R0254400B", 164.00m, 12, 24, "Audi", "Q5 (8R)", 2008, 2017),

            // =========================================================================
            // VOLKSWAGEN (8 generations: Golf IV, V, VI, VII, Passat B6, B7, B8, Tiguan 5N)
            // =========================================================================

            // VW Golf IV (1J) 1997-2003
            new("VAG-G4-BRK-01", "Rear Solid Brake Disc Pair 232mm",
                "Precision-machined solid rear brake discs for classic Golf IV 1.6/1.9 TDI hatchbacks and Variant wagons.",
                "Brakes", "Brembo", "1J0615601", 49.50m, 37, 24, "Volkswagen", "Golf IV (1J)", 1997, 2003),
            new("VAG-G4-BDY-01", "Front Door Lock Microswitch Actuator (Left)",
                "Complete central-locking door latch module resolving interior dome-light and alarm sensor faults.",
                "Body & Mirrors", "Febi Bilstein", "3B1837015A", 44.90m, 31, 24, "Volkswagen", "Golf IV (1J)", 1997, 2003),

            // VW Golf V (1K) 2003-2008
            new("VAG-G5-ENG-01", "Clutch Kit with Release Bearing (1.9 TDI 105HP)",
                "3-piece pressure plate, friction disc, and concentric slave cylinder engineered for crisp daily shifting.",
                "Engine", "Sachs", "03G141015G", 198.00m, 14, 24, "Volkswagen", "Golf V (1K)", 2003, 2008),
            new("VAG-G5-EXH-01", "Rear Silencer Muffler Dual-Tip Aluminized",
                "Corrosion-resistant replacement rear exhaust box preserving OEM acoustic tone on 1.6 MPI and 1.9 TDI.",
                "Exhaust", "Walker", "1K6253609G", 112.00m, 13, 24, "Volkswagen", "Golf V (1K)", 2003, 2008),

            // VW Golf VI (5K) 2008-2012
            new("VAG-G6-SUS-01", "Front Strut Top Mount & Bearing Kit",
                "Reinforced elastomer strut mount paired with low-friction axial bearing eliminating steering groan.",
                "Suspension", "SKF", "1K0412331B", 38.50m, 45, 24, "Volkswagen", "Golf VI (5K)", 2008, 2012),
            new("VAG-G6-LGT-01", "LED License Plate Lamp Pair (CANBUS Safe)",
                "Bright pure-white 6000K sealed LED number plate modules with OEM connector plug-and-play fit.",
                "Lighting", "Osram", "5K0943021B", 24.90m, 68, 24, "Volkswagen", "Golf VI (5K)", 2008, 2012),

            // VW Golf VII (5G) 2012-2020 — multi-category showcase (6 categories)
            new("VAG-G7-BRK-01", "Front Ceramic Brake Pad Set (312mm Caliper)",
                "Quiet, low-dust MQB front brake pads offering linear pedal response for Golf VII GTI/GTD/2.0 TDI.",
                "Brakes", "ATE", "5Q0698151B", 59.90m, 49, 24, "Volkswagen", "Golf VII (5G)", 2012, 2020),
            new("VAG-G7-FLT-01", "Complete 3-Filter Annual Service Pack",
                "Matched oil, engine air, and charcoal cabin filter bundle engineered for VW Golf VII 1.4 TSI / 1.5 TSI / 2.0 TDI.",
                "Filters", "Mann-Filter", "04L115562A", 48.50m, 57, 12, "Volkswagen", "Golf VII (5G)", 2012, 2020),
            new("VAG-G7-ENG-01", "Timing Belt Kit with Switchable Water Pump",
                "Complete EA288 diesel timing drive set featuring belt, guide rollers, tensioner, and OEM-spec coolant pump.",
                "Engine", "ContiTech", "04L198119A", 214.00m, 16, 36, "Volkswagen", "Golf VII (5G)", 2012, 2020),
            new("VAG-G7-COOL-01", "Dual-Zone Heater Core Matrix (Aluminium)",
                "High-efficiency internal cabin heater matrix solving clogged-core lukewarm passenger-side airflow on MQB vehicles.",
                "Cooling & AC", "Nissens", "5Q0819031A", 74.90m, 19, 24, "Volkswagen", "Golf VII (5G)", 2012, 2020),
            new("VAG-G7-WIP-01", "Front Flat Aero Wiper Blade Set (650/450mm)",
                "Precision tensioned steel spline wiper blades delivering silent high-speed sweeping for Golf VII windscreens.",
                "Wipers & Consumables", "Bosch", "5G1998002", 26.90m, 72, 12, "Volkswagen", "Golf VII (5G)", 2012, 2020),
            new("VAG-G7-LGT-01", "Halogen Headlight Assembly (Left, LED DRL Style)",
                "Direct-fit projector headlight housing with electric leveling motor and crystal-clear anti-UV polycarbonate lens.",
                "Lighting", "Hella", "5G1941005D", 189.00m, 12, 24, "Volkswagen", "Golf VII (5G)", 2012, 2020),

            // VW Passat B6 (3C) 2005-2010
            new("VAG-B6-ELE-01", "Electric Parking Brake Rear Caliper Actuator Motor",
                "12-spline replacement EPB drive motor complete with O-ring seal and Torx mounting bolts.",
                "Electrical", "TRW", "3C0998281A", 79.00m, 22, 24, "Volkswagen", "Passat B6 (3C)", 2005, 2010),
            new("VAG-B6-SUS-01", "Rear Shock Absorber Pair (Comfort Tuning)",
                "Gas-pressurized rear dampers engineered for Passat B6 estate and saloon highway stability.",
                "Suspension", "Monroe", "3C0513049BQ", 118.00m, 17, 24, "Volkswagen", "Passat B6 (3C)", 2005, 2010),

            // VW Passat B7 2010-2014
            new("VAG-B7-EXH-01", "Diesel Particulate Filter (DPF) Euro 5 Direct Fit",
                "Cordierite substrate replacement DPF complete with sensor ports and stainless mounting flange.",
                "Exhaust", "Walker", "3AA254700X", 489.00m, 0, 24, "Volkswagen", "Passat B7", 2010, 2014), // OUT OF STOCK #3
            new("VAG-B7-FLT-01", "High-Efficiency Engine Air Filter Element",
                "Deep-pleat cellulose media element safeguarding turbo compressor blades from dust ingress.",
                "Filters", "Mahle", "1K0129620D", 16.90m, 65, 12, "Volkswagen", "Passat B7", 2010, 2014),

            // VW Passat B8 2014-2023
            new("VAG-B8-COOL-01", "Auxiliary Electric Coolant Circulation Pump",
                "After-run brushless coolant pump preventing turbocharger and EGR heat-soak after motorway drives.",
                "Cooling & AC", "Pierburg", "5Q0965561B", 89.50m, 18, 24, "Volkswagen", "Passat B8", 2014, 2023),
            new("VAG-B8-BDY-01", "Power Tailgate Gas Strut Pair (Variant Estate)",
                "Heavy-duty liftgate supports restoring effortless full-height boot opening even in freezing temperatures.",
                "Body & Mirrors", "Febi Bilstein", "3G9827550", 48.00m, 26, 24, "Volkswagen", "Passat B8", 2014, 2023),

            // VW Tiguan (5N) 2007-2016
            new("VAG-TIG-BRK-01", "Front Brake Disc & Pad Kit 312mm (4Motion)",
                "High-carbon ventilated front discs paired with matched noise-damped pads for heavy AWD Tiguan SUVs.",
                "Brakes", "Textar", "5N0698151", 128.00m, 16, 24, "Volkswagen", "Tiguan (5N)", 2007, 2016),
            new("VAG-TIG-ELE-01", "Crankshaft Position Impulse Sensor",
                "Hall-effect engine speed sensor curing intermittent no-start and tachometer dropout symptoms.",
                "Electrical", "Bosch", "03L957147A", 36.90m, 33, 24, "Volkswagen", "Tiguan (5N)", 2007, 2016),

            // =========================================================================
            // SKODA (3 generations: Octavia II 1Z, Octavia III 5E, Superb II 3T)
            // =========================================================================

            // Skoda Octavia II (1Z) 2004-2013
            new("SKO-O2-SUS-01", "Front Lower Wishbone Bush Console Set",
                "Solid-rubber heavy-duty rear console bushings upgrading factory voided bushes for sharper steering feedback.",
                "Suspension", "Lemförder", "1K0199231J", 46.50m, 35, 24, "Skoda", "Octavia II (1Z)", 2004, 2013),
            new("SKO-O2-ENG-01", "Auxiliary Serpentine Poly-V Drive Belt 6PK1050",
                "EPDM ribbed V-belt driving alternator and A/C compressor quietly across hot and sub-zero seasons.",
                "Engine", "Gates", "03L903137T", 17.50m, 74, 24, "Skoda", "Octavia II (1Z)", 2004, 2013),

            // Skoda Octavia III (5E) 2013-2020 — multi-category showcase (5 categories)
            new("SKO-O3-BRK-01", "Rear Brake Pad Set (Solid/Vented 272mm)",
                "Quiet low-copper organic brake pads with anti-squeal shims for Octavia III 1.4 TSI / 1.6 TDI / 2.0 TDI.",
                "Brakes", "Brembo", "5Q0698451B", 38.90m, 52, 24, "Skoda", "Octavia III (5E)", 2013, 2020),
            new("SKO-O3-FLT-01", "Air & Carbon Cabin Filter Maintenance Pair",
                "Direct-fit pleated engine air filter and activated charcoal cabin element tailored for MQB Octavia III.",
                "Filters", "Mann-Filter", "5Q0129620B", 36.00m, 43, 12, "Skoda", "Octavia III (5E)", 2013, 2020),
            new("SKO-O3-WIP-01", "Dual Windshield Washer Pump Motor",
                "12V twin-outlet high-pressure washer pump supplying crisp front and rear screen spray.",
                "Wipers & Consumables", "Febi Bilstein", "1K6955651", 15.90m, 59, 24, "Skoda", "Octavia III (5E)", 2013, 2020),
            new("SKO-O3-EXH-01", "Downstream Lambda Oxygen Sensor (Euro 6)",
                "Planar 4-wire heated O2 monitor checking catalytic converter efficiency on TSI petrol models.",
                "Exhaust", "NGK", "04E906262H", 89.00m, 15, 24, "Skoda", "Octavia III (5E)", 2013, 2020),
            new("SKO-O3-LGT-01", "Front Fog Light Cornering Assembly (Left)",
                "Clear projector-style bumper fog lamp with H8 bulb included and integrated cornering beam optics.",
                "Lighting", "Valeo", "5E0941701", 49.00m, 24, 24, "Skoda", "Octavia III (5E)", 2013, 2020),

            // Skoda Superb II (3T) 2008-2015
            new("SKO-S2-COOL-01", "Intercooler Charge Air Radiator",
                "High-flow fin-and-tube intercooler minimizing turbo intake temperatures for consistent summer overtaking power.",
                "Cooling & AC", "Nissens", "1K0145803S", 142.00m, 13, 24, "Skoda", "Superb II (3T)", 2008, 2015),
            new("SKO-S2-BDY-01", "Front Fender Arch Inner Liner (Right)",
                "Molded impact-resistant PP splash guard protecting headlights, washer bottle, and suspension strut from road salt.",
                "Body & Mirrors", "Magneti Marelli", "3T0809958", 34.00m, 29, 12, "Skoda", "Superb II (3T)", 2008, 2015),

            // =========================================================================
            // TOYOTA (3 generations: Corolla E150/E180, Avensis T27, RAV4 XA40)
            // =========================================================================

            // Toyota Corolla (E150/E180) 2007-2018
            new("TOY-COR-BRK-01", "Front Brake Pad Set (Akebono Spec)",
                "Ultra-low-noise ceramic compound pads matching factory Toyota pedal feel and rotor friendliness.",
                "Brakes", "ATE", "04465-02220", 47.90m, 41, 24, "Toyota", "Corolla (E150/E180)", 2007, 2018),
            new("TOY-COR-ENG-01", "Iridium Tough Spark Plug Set (4pcs, 1.6 Valvematic)",
                "Laser-welded fine-wire iridium plugs rated for 90,000 km with crisp cold-weather ignition.",
                "Engine", "Denso", "90919-01253", 52.00m, 36, 24, "Toyota", "Corolla (E150/E180)", 2007, 2018),
            new("TOY-COR-FLT-01", "Cabin Air Filter Charcoal Anti-Odor",
                "High-efficiency electrostatic fleece filter trapping fine dust, pollen, and diesel soot.",
                "Filters", "Mann-Filter", "87139-02020", 18.90m, 67, 12, "Toyota", "Corolla (E150/E180)", 2007, 2018),

            // Toyota Avensis (T27) 2009-2018
            new("TOY-AVE-SUS-01", "Front Gas Shock Absorber (Right)",
                "Direct-fit strut restoring composed highway damping on Avensis T27 saloon and wagon models.",
                "Suspension", "Sachs", "48510-09W70", 96.00m, 16, 24, "Toyota", "Avensis (T27)", 2009, 2018),
            new("TOY-AVE-EXH-01", "Exhaust Center Pipe Gasket & Spring Bolt Kit",
                "Multi-layer fire-ring flange gasket with calibrated compression springs eliminating exhaust leaks.",
                "Exhaust", "Walker", "17451-0D020", 21.50m, 48, 24, "Toyota", "Avensis (T27)", 2009, 2018),

            // Toyota RAV4 (XA40) 2013-2018
            new("TOY-RAV-COOL-01", "Engine Radiator Assembly (2.0 Petrol / 2.0 D-4D)",
                "Corrosion-resistant aluminium core radiator matching factory fan shroud and automatic cooler mounts.",
                "Cooling & AC", "Denso", "16400-0R050", 168.00m, 9, 24, "Toyota", "RAV4 (XA40)", 2013, 2018), // low stock
            new("TOY-RAV-WIP-01", "Hybrid All-Season Wiper Blade Set (650/400mm)",
                "Aerodynamic shell blades keeping steady contact pressure in heavy rain and wet snow.",
                "Wipers & Consumables", "Denso", "85212-42130", 28.90m, 45, 12, "Toyota", "RAV4 (XA40)", 2013, 2018),

            // =========================================================================
            // OPEL (3 generations: Astra H, Astra J, Insignia A)
            // =========================================================================

            // Opel Astra H 2004-2010
            new("OPL-ASH-ELE-01", "Direct Ignition Coil Rail Module (1.6/1.8 Ecotec)",
                "Integrated 4-cylinder coil cassette resolving misfire codes P0300-P0304 and rough acceleration.",
                "Electrical", "NGK", "1208021", 104.00m, 23, 24, "Opel", "Astra H", 2004, 2010),
            new("OPL-ASH-SUS-01", "Front Wheel Bearing Hub with ABS Sensor (5-Stud)",
                "Sealed third-generation hub assembly pre-fitted with magnetic encoder ring for Astra H models.",
                "Suspension", "SKF", "1603254", 94.50m, 19, 36, "Opel", "Astra H", 2004, 2010),

            // Opel Astra J 2009-2015 — multi-category showcase (5 categories)
            new("OPL-ASJ-BRK-01", "Front Vented Brake Disc Pair 300mm",
                "High-carbon UV-coated discs offering quiet, fade-resistant braking for Astra J hatchbacks and Sports Tourer.",
                "Brakes", "TRW", "13502050", 86.00m, 29, 24, "Opel", "Astra J", 2009, 2015),
            new("OPL-ASJ-ENG-01", "Camshaft Cover Gasket & PCV Valve Membrane Kit",
                "Complete oil-resistant rocker cover seal solving high-vacuum whistling and oil leaks on 1.4 Turbo A14NET engines.",
                "Engine", "Febi Bilstein", "55573746", 44.50m, 34, 24, "Opel", "Astra J", 2009, 2015),
            new("OPL-ASJ-COOL-01", "Plastic-Free Aluminium Thermostat Housing (103°C)",
                "Upgraded aluminium coolant thermostat body eliminating brittle OEM housing cracks on 1.4 Turbo motors.",
                "Cooling & AC", "Mahle", "55593034", 68.90m, 6, 24, "Opel", "Astra J", 2009, 2015), // low stock
            new("OPL-ASJ-BDY-01", "Heated Side Mirror Glass (Right, Convex)",
                "Wide-view convex heated glass with OE backing clips snapping directly into Astra J mirror housings.",
                "Body & Mirrors", "Magneti Marelli", "13247128", 22.90m, 41, 12, "Opel", "Astra J", 2009, 2015),
            new("OPL-ASJ-ELE-01", "120A Alternator Regulator & Brush Pack",
                "Direct-fit voltage control unit restoring steady 14.2V charging output under heavy headlight and defroster loads.",
                "Electrical", "Bosch", "13502585", 49.00m, 27, 24, "Opel", "Astra J", 2009, 2015),

            // Opel Insignia A 2008-2017
            new("OPL-INS-EXH-01", "EGR Cooler & Bypass Valve Seal Set (2.0 CDTI)",
                "High-temp multi-layer steel gaskets stopping coolant seepage around the Insignia A EGR housing.",
                "Exhaust", "Pierburg", "55566188", 28.50m, 38, 24, "Opel", "Insignia A", 2008, 2017),
            new("OPL-INS-LGT-01", "Bi-Xenon AFL Cornering Bulb D1S (Pair)",
                "Matched pair of ECE-approved D1S HID xenon bulbs giving uniform color temperature and sharp cutoff.",
                "Lighting", "Osram", "2098407", 119.00m, 14, 36, "Opel", "Insignia A", 2008, 2017),

            // =========================================================================
            // FORD (3 generations: Focus Mk2, Focus Mk3, Mondeo Mk4)
            // =========================================================================

            // Ford Focus Mk2 2004-2011
            new("FRD-F2-SUS-01", "Rear Trailing Arm Bushings (Left & Right Pair)",
                "Heavy-duty vulcanized rubber bushings eliminating rear-end instability and uneven inside tire wear.",
                "Suspension", "Lemförder", "1328382", 52.00m, 31, 24, "Ford", "Focus Mk2", 2004, 2011),
            new("FRD-F2-LGT-01", "Clear Lens Front Headlight Assembly (Right)",
                "OEM-spec chrome-reflector headlamp unit complete with integrated leveling adjuster and dust covers.",
                "Lighting", "Hella", "1521192", 129.00m, 13, 24, "Ford", "Focus Mk2", 2004, 2011),

            // Ford Focus Mk3 2011-2018 — multi-category showcase (5 categories)
            new("FRD-F3-BRK-01", "Front Brake Pad Set (278mm/300mm Rotor)",
                "Low-dust organic ceramic pads delivering predictable cold and hot braking on Focus Mk3 EcoBoost and TDCi.",
                "Brakes", "Textar", "1756395", 44.90m, 46, 24, "Ford", "Focus Mk3", 2011, 2018),
            new("FRD-F3-SUS-01", "Front Lower Wishbone Control Arm (Left)",
                "Pressed-steel control arm complete with ball joint and hydro-bushing restoring crisp turn-in precision.",
                "Suspension", "TRW", "1865178", 89.00m, 21, 24, "Ford", "Focus Mk3", 2011, 2018),
            new("FRD-F3-FLT-01", "Engine Oil Filter Spin-On (1.0/1.5/1.6 EcoBoost)",
                "Anti-drainback silicone valve filter guaranteeing instant oil pressure protection on turbocharged EcoBoost starts.",
                "Filters", "Bosch", "1883037", 11.90m, 82, 12, "Ford", "Focus Mk3", 2011, 2018),
            new("FRD-F3-WIP-01", "Contoured Aero Wiper Blade Set (700/700mm)",
                "Extra-long twin flat blades engineered for the opposed butterfly wiper system of the Ford Focus Mk3.",
                "Wipers & Consumables", "Valeo", "1721865", 32.50m, 47, 12, "Ford", "Focus Mk3", 2011, 2018),
            new("FRD-F3-EXH-01", "Upstream Wideband Lambda Sensor (EcoBoost)",
                "Fast-heat response O2 sensor curing sluggish throttle response and rich-mixture DTC codes.",
                "Exhaust", "Denso", "1762381", 92.00m, 16, 24, "Ford", "Focus Mk3", 2011, 2018),

            // Ford Mondeo Mk4 2007-2014
            new("FRD-M4-ENG-01", "Complete Clutch & Concentric Slave Cylinder Kit",
                "Self-adjusting pressure plate and heavy-duty friction disc built for high-torque 2.0 TDCi towing.",
                "Engine", "LuK", "1760742", 249.00m, 12, 24, "Ford", "Mondeo Mk4", 2007, 2014),
            new("FRD-M4-COOL-01", "A/C Condenser Aluminium Parallel Flow",
                "Direct-fit replacement air conditioning condenser with factory O-rings for Mondeo Mk4 saloons and estates.",
                "Cooling & AC", "Nissens", "1516837", 118.00m, 14, 24, "Ford", "Mondeo Mk4", 2007, 2014),

            // =========================================================================
            // RENAULT (2 generations: Megane III, Clio IV)
            // =========================================================================

            // Renault Megane III 2008-2016
            new("REN-M3-BRK-01", "Rear Brake Disc with Integrated Wheel Bearing",
                "Complete factory-pressed rear hub rotor featuring pre-installed SKF bearing and ABS magnetic ring.",
                "Brakes", "ATE", "432000018R", 114.00m, 18, 24, "Renault", "Megane III", 2008, 2016),
            new("REN-M3-FLT-01", "Diesel Fuel Filter with Water Sensor (1.5 dCi)",
                "Ultra-fine 2-micron pleated separator protecting sensitive Delphi/Continental piezo fuel injectors.",
                "Filters", "Mann-Filter", "164004350R", 32.90m, 39, 12, "Renault", "Megane III", 2008, 2016),
            new("REN-M3-BDY-01", "Tailgate Gas Strut Pair (Hatchback)",
                "Cold-weather stabilized nitrogen struts restoring smooth lift and firm open-position hold.",
                "Body & Mirrors", "Monroe", "904500004R", 31.50m, 34, 24, "Renault", "Megane III", 2008, 2016),

            // Renault Clio IV 2012-2019
            new("REN-C4-ENG-01", "Timing Belt & Water Pump Kit (1.5 dCi K9K)",
                "Complete synchronous drive kit replacing belt, tensioner pulley, and water pump in one job.",
                "Engine", "Gates", "130C12144R", 129.00m, 22, 36, "Renault", "Clio IV", 2012, 2019),
            new("REN-C4-LGT-01", "LED Daytime Running Light Strip (Left Bumper)",
                "Watertight IP67 replacement DRL module delivering crisp signature illumination on Clio IV front bumpers.",
                "Lighting", "Valeo", "266057986R", 64.90m, 8, 24, "Renault", "Clio IV", 2012, 2019), // low stock
            new("REN-C4-WIP-01", "Front Flat Wiper Blade Set (650/350mm)",
                "Low-profile aerodynamic wiper blades fitted with dedicated Renault bayonet connectors.",
                "Wipers & Consumables", "Valeo", "288904593R", 23.90m, 54, 12, "Renault", "Clio IV", 2012, 2019),

            // =========================================================================
            // PEUGEOT (2 generations: 308 I/II, 208)
            // =========================================================================

            // Peugeot 308 I/II 2007-2021
            new("PEU-308-BRK-01", "Front Brake Pad Set (283/304mm Disc)",
                "ECE R90 certified pads delivering smooth progressive stops and minimal dust for 308 hatch and SW models.",
                "Brakes", "Brembo", "1610104080", 43.90m, 39, 24, "Peugeot", "308 I/II", 2007, 2021),
            new("PEU-308-FLT-01", "Activated Charcoal Cabin Air Filter Twin Pack",
                "Two-piece OEM-style interior air filter blocking soot, exhaust fumes, and seasonal pollen.",
                "Filters", "Mahle", "647993", 21.90m, 61, 12, "Peugeot", "308 I/II", 2007, 2021),
            new("PEU-308-EXH-01", "DPF Fuel Additive Tank Pump Connector & Valve",
                "Precision Eolys dosing valve and seal kit maintaining automatic FAP particulate filter regeneration.",
                "Exhaust", "Walker", "1610114880", 79.00m, 12, 24, "Peugeot", "308 I/II", 2007, 2021),

            // Peugeot 208 2012-2019
            new("PEU-208-SUS-01", "Front Shock Absorber Set (Gas-Charged)",
                "Matched twin-tube front struts restoring supple urban ride comfort and agile cornering balance.",
                "Suspension", "Monroe", "9800452180", 112.00m, 19, 24, "Peugeot", "208", 2012, 2019),
            new("PEU-208-ELE-01", "High-Torque 12V Starter Motor (1.2 PureTech / 1.6 HDi)",
                "Direct-fit starter engineered for frequent urban start-stop cranking durability.",
                "Electrical", "Valeo", "5802CG", 149.00m, 13, 24, "Peugeot", "208", 2012, 2019),
            new("PEU-208-BDY-01", "Left Wing Mirror Cap Cover (Gloss Black)",
                "Direct snap-on ABS outer mirror housing upgrade replacing cracked or sun-faded shells.",
                "Body & Mirrors", "Magneti Marelli", "96734614XT", 24.50m, 42, 12, "Peugeot", "208", 2012, 2019),

            // =========================================================================
            // HONDA (2 generations: Civic VIII/IX, Accord VIII)
            // =========================================================================

            // Honda Civic VIII/IX 2006-2017
            new("HON-CIV-BRK-01", "Front Brake Pad Set (1.8 i-VTEC / 2.2 i-CDTi)",
                "Quiet ceramic compound pads with stainless anti-rattle hardware matching factory Honda brake feel.",
                "Brakes", "ATE", "45022-SMG-E01", 49.90m, 33, 24, "Honda", "Civic VIII/IX", 2006, 2017),
            new("HON-CIV-ENG-01", "Alternator & A/C Poly-V Drive Belt (1.8 i-VTEC)",
                "Precision ribbed EPDM serpentine belt with high flex-fatigue life for high-revving VTEC engines.",
                "Engine", "ContiTech", "31110-RNA-G01", 22.90m, 51, 24, "Honda", "Civic VIII/IX", 2006, 2017),
            new("HON-CIV-COOL-01", "Engine Cooling Thermostat 82°C with Seal",
                "Wax-element OEM-calibrated thermostat guaranteeing rapid warm-up and stable highway coolant temp.",
                "Cooling & AC", "Gates", "19301-RNA-305", 24.50m, 43, 24, "Honda", "Civic VIII/IX", 2006, 2017),

            // Honda Accord VIII 2008-2015
            new("HON-ACC-SUS-01", "Front Upper Control Arm with Ball Joint (Right)",
                "Forged aluminium upper wishbone assembly eliminating front wheel camber drift and clunking.",
                "Suspension", "TRW", "51450-TL1-E01", 89.00m, 15, 24, "Honda", "Accord VIII", 2008, 2015),
            new("HON-ACC-EXH-01", "Pre-Cat Oxygen Lambda Sensor (2.0/2.4 i-VTEC)",
                "Direct-plug air-fuel ratio sensor ensuring sharp fuel trim accuracy and clean emissions passes.",
                "Exhaust", "NGK", "36531-RL5-A01", 124.00m, 5, 24, "Honda", "Accord VIII", 2008, 2015), // low stock
            new("HON-ACC-ELE-01", "Blower Motor Resistor Module (Climate Control)",
                "OEM-spec thermal control module restoring full fan speed selection across auto climate systems.",
                "Electrical", "Denso", "79330-TL1-G01", 46.90m, 26, 24, "Honda", "Accord VIII", 2008, 2015),

            // =========================================================================
            // NISSAN (2 generations: Qashqai J10, Qashqai J11)
            // =========================================================================

            // Nissan Qashqai J10 2007-2013
            new("NIS-Q10-BRK-01", "Front Brake Pad & Disc Kit 296mm",
                "Matched coated vented discs and noise-damped pads suited for Qashqai J10 1.5 dCi and 2.0 petrol SUVs.",
                "Brakes", "Brembo", "D1060-JD00A", 112.00m, 24, 24, "Nissan", "Qashqai J10", 2007, 2013),
            new("NIS-Q10-SUS-01", "Front Lower Control Arm Complete (Left)",
                "Reinforced steel wishbone with pressed rubber bushes and heavy-duty lower ball joint.",
                "Suspension", "Febi Bilstein", "54501-JD000", 79.00m, 22, 24, "Nissan", "Qashqai J10", 2007, 2013),
            new("NIS-Q10-BDY-01", "Exterior Tailgate Boot Release Switch Handle",
                "Sealed rubberized microswitch assembly fixing non-responsive Qashqai hatch release latches.",
                "Body & Mirrors", "Magneti Marelli", "90602-JD004", 26.90m, 37, 12, "Nissan", "Qashqai J10", 2007, 2013),

            // Nissan Qashqai J11 2013-2021
            new("NIS-Q11-FLT-01", "Engine Air Filter Panel (1.2 DIG-T / 1.5 dCi)",
                "Multi-density synthetic filter media engineered to capture fine dust without restricting turbo airflow.",
                "Filters", "Mann-Filter", "16546-4BA1A", 19.90m, 55, 12, "Nissan", "Qashqai J11", 2013, 2021),
            new("NIS-Q11-COOL-01", "A/C Condenser with Receiver Drier (R1234yf/R134a)",
                "High-durability aluminium parallel condenser preventing notorious stone-chip leaks on J11 crossovers.",
                "Cooling & AC", "Nissens", "92100-4EA0A", 136.00m, 0, 24, "Nissan", "Qashqai J11", 2013, 2021), // OUT OF STOCK #4
            new("NIS-Q11-LGT-01", "Headlight Assembly with LED Signature (Right)",
                "Complete factory-contour projector lamp featuring bright LED daytime running light strip and leveling motor.",
                "Lighting", "Valeo", "26010-4EA0A", 234.00m, 9, 24, "Nissan", "Qashqai J11", 2013, 2021), // low stock

            // =========================================================================
            // EXTRA CROSS-CATEGORY DEPTH (bringing all 10 categories cleanly >= 10 parts)
            // =========================================================================
            new("BMW-E90-WIP-01", "Rear Touring Tailgate Wiper Blade 300mm",
                "Silent natural-rubber rear wiper blade tailored for BMW E91 Touring hatch glass.",
                "Wipers & Consumables", "Bosch", "61627129280", 14.90m, 60, 12, "BMW", "3 Series (E90/E91)", 2005, 2012),
            new("MB-W204-LGT-01", "LED Mirror Turn Signal Repeater (Left)",
                "Clear-lens amber LED indicator strip sealing tightly into Mercedes W204 side mirrors.",
                "Lighting", "Hella", "A2048200721", 39.50m, 27, 24, "Mercedes-Benz", "C-Class (W204)", 2007, 2014),
            new("AUD-B8-FLT-01", "Engine Oil Filter Cartridge (2.0 TDI Common Rail)",
                "OEM-grade fleece oil filter element with rubber bypass seal and lid O-ring.",
                "Filters", "Mahle", "03L115562", 12.90m, 85, 12, "Audi", "A4 (B8)", 2008, 2015),
            new("AUD-B8-LGT-01", "LED Rear Tail Light Outer Unit (Right, Sedan)",
                "Bright OEM-style LED rear lamp cluster for Audi A4 B8 facelift and pre-facelift sedans.",
                "Lighting", "Hella", "8K5945096B", 168.00m, 14, 24, "Audi", "A4 (B8)", 2008, 2015),
            new("VAG-G7-EXH-01", "Stainless Exhaust Flex Pipe Clamp 55x90mm",
                "Double-bolt stainless repair sleeve joining center and rear exhaust sections cleanly without welding.",
                "Exhaust", "Walker", "1K0253141M", 19.90m, 63, 24, "Volkswagen", "Golf VII (5G)", 2012, 2020),
            new("VAG-G7-BDY-01", "Front Bumper Lower Honeycomb Fog Grille (Left)",
                "UV-stabilized matte black ABS grille insert matching factory Golf VII bumper clips.",
                "Body & Mirrors", "Magneti Marelli", "5G0853665", 29.00m, 34, 12, "Volkswagen", "Golf VII (5G)", 2012, 2020),
            new("BMW-F30-EXH-01", "Turbocharger Oil Feed & Exhaust Gasket Kit",
                "Multi-layer stainless steel flange gaskets preventing exhaust soot leaks after turbo servicing.",
                "Exhaust", "Mahle", "18307553601", 32.50m, 36, 24, "BMW", "3 Series (F30)", 2012, 2019),
            new("SKO-O3-ELE-01", "Parking Distance Control (PDC) Sensor (Painted Prime)",
                "Ultrasonic rear/front bumper parking sensor matching factory MQB wiring harness connectors.",
                "Electrical", "Bosch", "5Q0919275B", 38.90m, 44, 24, "Skoda", "Octavia III (5E)", 2013, 2020),
            new("OPL-ASJ-FLT-01", "Air & Oil Filter Quick Service Kit (1.7 CDTI)",
                "Precision-matched engine air element and oil cartridge set for routine Astra J diesel servicing.",
                "Filters", "Mann-Filter", "13272717", 27.90m, 48, 12, "Opel", "Astra J", 2009, 2015),
            new("FRD-F3-COOL-01", "Radiator Overflow Expansion Tank with Cap",
                "Pressurized translucent coolant reservoir preventing micro-crack leaks on Focus Mk3 EcoBoost models.",
                "Cooling & AC", "Febi Bilstein", "1717053", 33.90m, 37, 24, "Ford", "Focus Mk3", 2011, 2018),
            new("BMW-F30-SUS-01", "Front Tension Strut Hydro-Bushing Pair",
                "Precision-molded hydraulic bushings eliminating steering wheel vibration under braking on F30 chassis.",
                "Suspension", "Lemförder", "31126852991", 64.00m, 25, 24, "BMW", "3 Series (F30)", 2012, 2019),
            new("MB-W204-ENG-01", "Timing Chain Tensioner & Guide Kit (M271)",
                "Upgraded hydraulic chain tensioner and upper guides addressing cold-start rattle on C180/C200 CGI.",
                "Engine", "INA", "A2710500911", 159.00m, 14, 36, "Mercedes-Benz", "C-Class (W204)", 2007, 2014),
            new("BMW-E90-ELE-01", "Crankcase Ventilation Valve & Hose Heater Element",
                "OEM-spec PCV heating harness preventing winter moisture freeze-up on BMW petrol engines.",
                "Electrical", "Febi Bilstein", "11617534237", 48.50m, 28, 24, "BMW", "3 Series (E90/E91)", 2005, 2012),
            new("AUD-B8-WIP-01", "Front Aero Wiper Blade Set (600/500mm)",
                "Dual-rail frameless rubber blades providing quiet, chatter-free clearing across all speeds.",
                "Wipers & Consumables", "Bosch", "8K1998002A", 27.90m, 64, 12, "Audi", "A4 (B8)", 2008, 2015),
            new("VAG-G7-SUS-01", "Rear Stabilizer Drop Link Pair (MQB Platform)",
                "Corrosion-proof coated sway bar links eliminating rear-axle knocking on speed bumps.",
                "Suspension", "TRW", "5Q0505465A", 36.50m, 41, 24, "Volkswagen", "Golf VII (5G)", 2012, 2020),
            new("BMW-F30-ENG-01", "Electric Turbo Waste-Gate Actuator Rod",
                "Stainless adjustable actuator linkage restoring crisp boost pressure control on N20 petrol motors.",
                "Engine", "Pierburg", "11657638783", 94.00m, 8, 24, "BMW", "3 Series (F30)", 2012, 2019), // low stock
            new("SKO-O3-BDY-01", "Front Hood Lift Gas Strut (Heavy-Duty)",
                "Single OEM-strength bonnet gas spring replacing worn struts on Skoda Octavia III.",
                "Body & Mirrors", "Febi Bilstein", "5E0823359", 22.90m, 44, 24, "Skoda", "Octavia III (5E)", 2013, 2020),
            new("MB-W204-FLT-01", "Fuel Filter Element with Water Separator (OM651)",
                "High-pressure diesel canister filter keeping Delphi injectors spotless over extended intervals.",
                "Filters", "Mann-Filter", "A6510901652", 42.50m, 31, 12, "Mercedes-Benz", "C-Class (W204)", 2007, 2014),
            new("BMW-E90-FLT-01", "Oil Filter Kit with Housing Cap O-Rings",
                "Classic cartridge oil filter supplied with crush washer and viton cap seals for BMW N47/N52/M57.",
                "Filters", "Mahle", "11427566327", 13.50m, 79, 12, "BMW", "3 Series (E90/E91)", 2005, 2012),
            new("FRD-F3-ENG-01", "Timing Belt Drive Kit (1.5/1.6 TDCi)",
                "Reinforced synchronous belt, tensioner, and guide pulleys engineered for long motorway intervals.",
                "Engine", "INA", "1753586", 138.00m, 15, 36, "Ford", "Focus Mk3", 2011, 2018),
            new("OPL-ASJ-BRK-02", "Rear Brake Pad Set (Electric Parking Brake)",
                "Low-dust quiet rear axle pads engineered for EPB-equipped Astra J hatch and tourer trims.",
                "Brakes", "ATE", "13407755", 41.90m, 36, 24, "Opel", "Astra J", 2009, 2015),
            new("TOY-COR-BDY-01", "Exterior Door Handle Chrome Trim Set (4pcs)",
                "Weather-sealed UV-coated handle covers upgrading worn painted pulls on Toyota Corolla E150/E180.",
                "Body & Mirrors", "Magneti Marelli", "69210-02110", 29.90m, 33, 12, "Toyota", "Corolla (E150/E180)", 2007, 2018),
            new("VAG-G7-ELE-01", "12V Start-Stop EFB Battery 70Ah 680A",
                "Enhanced Flooded Battery built for high charge acceptance in modern VW MQB start-stop vehicles.",
                "Electrical", "Varta", "000915105EC", 164.00m, 19, 36, "Volkswagen", "Golf VII (5G)", 2012, 2020),
            new("MB-W204-WIP-01", "Front Aero Wiper Blade Set (600/600mm)",
                "Symmetric flat wiper blades designed with OEM bayonet adapter for W204 sedans and estates.",
                "Wipers & Consumables", "Bosch", "A2048201945", 28.90m, 52, 12, "Mercedes-Benz", "C-Class (W204)", 2007, 2014),
            new("AUD-B8-ELE-01", "Heated Washer Nozzle Spray Jet Pair",
                "Thermostatically warmed dual-fan spray jets preventing frozen nozzles down to -30°C.",
                "Electrical", "Febi Bilstein", "8J0955987G", 34.50m, 41, 24, "Audi", "A4 (B8)", 2008, 2015),
            new("BMW-E90-BRK-02", "Brake Pad Electronic Wear Sensor (Rear)",
                "OEM-length abrasion sensor cable restoring instrument cluster brake service interval reset.",
                "Brakes", "ATE", "34356789445", 16.90m, 58, 24, "BMW", "3 Series (E90/E91)", 2005, 2012),
            new("REN-M3-EXH-01", "Exhaust Rubber Mounting Bracket Rear",
                "Heat-resistant EPDM hanger strap eliminating rear exhaust sway and underbody rattle.",
                "Exhaust", "Walker", "8200035448", 12.90m, 64, 24, "Renault", "Megane III", 2008, 2016),
            new("NIS-Q10-ENG-01", "Intercooler Turbo Boost Hose (Upper Silicone)",
                "Reinforced oil-resistant turbo intake hose curing split-hose boost loss on 1.5 dCi engines.",
                "Engine", "Gates", "14460-BB30A", 54.00m, 23, 24, "Nissan", "Qashqai J10", 2007, 2013),
            new("HON-CIV-LGT-01", "Side Mirror LED Blinker Indicator (Right)",
                "Sealed amber LED repeater lens fitting Civic VIII/IX folding door mirrors.",
                "Lighting", "Magneti Marelli", "34300-SMG-E01", 28.90m, 35, 12, "Honda", "Civic VIII/IX", 2006, 2017),
            new("PEU-308-COOL-01", "Radiator Cooling Fan Resistor Relay",
                "Precision thermal resistor unit fixing high-speed-only fan operation on Peugeot 308 models.",
                "Cooling & AC", "Valeo", "1308CN", 27.50m, 39, 24, "Peugeot", "308 I/II", 2007, 2021),

            // =========================================================================
            // UNIVERSAL CONSUMABLES (8 items — VehicleMake = null, VehicleModel = null)
            // =========================================================================
            new("UNI-OIL-5W30", "Full Synthetic Engine Oil 5W-30 Longlife III (5L)",
                "Low-SAPS API SP / ACEA C3 synthetic motor oil suitable for modern petrol and DPF-equipped diesel engines (VW 504/507, MB 229.51, BMW LL-04).",
                "Wipers & Consumables", "Mahle", "ACEA-C3-5W30", 48.90m, 68, 24, null, null, null, null),
            new("UNI-BRK-DOT4", "DOT 4 LV High-Boiling Brake Fluid (1L)",
                "Low-viscosity synthetic brake fluid engineered for ABS, ESP, and rapid cold-weather electronic braking response.",
                "Wipers & Consumables", "ATE", "03.9901-6402", 14.90m, 76, 24, null, null, null, null),
            new("UNI-COOL-G12P", "G12+ Ready-Mix Coolant Antifreeze -37°C (1.5L)",
                "Silicate-free organic acid technology (OAT) violet antifreeze protecting aluminium radiators and water pumps year-round.",
                "Cooling & AC", "Febi Bilstein", "G12PLUS-1.5L", 11.90m, 84, 24, null, null, null, null),
            new("UNI-WIP-WASH", "Winter Windshield Washer Fluid -20°C (4L)",
                "Streak-free citrus-scented anti-freeze screen wash safe for polycarbonate headlights, rubber seals, and paintwork.",
                "Wipers & Consumables", "Bosch", "WWF-20C-4L", 8.90m, 85, 12, null, null, null, null),
            new("UNI-LGT-H7LL", "H7 Longlife Halogen Headlight Bulbs (Pair, 55W)",
                "Extended-service-life ECE-approved H7 12V bulbs offering up to 3x lifespan over standard halogens.",
                "Lighting", "Osram", "64210ULT-2P", 16.50m, 79, 24, null, null, null, null),
            new("UNI-LGT-W5W", "W5W T10 LED Interior & Position Bulbs (Pair)",
                "Warm-white 4000K retrofit wedge bulbs upgrading parking lamps, glovebox, and cabin dome illumination.",
                "Lighting", "Osram", "2825DWW-02B", 13.90m, 74, 24, null, null, null, null),
            new("UNI-ELE-BAT70", "Universal Silver Dynamic AGM Battery 70Ah 760A",
                "High-cycle Absorbent Glass Mat 12V battery engineered for heavy electronics loads and start-stop vehicles.",
                "Electrical", "Varta", "570901076", 189.00m, 17, 36, null, null, null, null),
            new("UNI-EXH-CLN", "DPF & Catalytic Converter System Cleaner (300ml)",
                "Fuel-system additive lowering soot ignition temperature to support clean passive DPF regeneration on urban trips.",
                "Exhaust", "Walker", "DPF-CLN-300", 17.90m, 62, 12, null, null, null, null)
        ];

        public static async Task SeedAsync(AppDbContext db, ILogger logger)
        {
            // 1. Ensure all 10 categories exist (idempotent by name, case-insensitive)
            var existingCategories = await db.Categories.ToListAsync();
            var catByName = existingCategories.ToDictionary(c => c.Name, StringComparer.OrdinalIgnoreCase);

            var addedCategories = 0;
            foreach (var cs in CategorySeeds)
            {
                if (!catByName.ContainsKey(cs.Name))
                {
                    var cat = new Category
                    {
                        Name = cs.Name,
                        Description = cs.Description
                    };
                    db.Categories.Add(cat);
                    catByName[cs.Name] = cat;
                    addedCategories++;
                }
            }

            if (addedCategories > 0)
                await db.SaveChangesAsync();

            // 2. Seed catalog parts idempotently by unique SKU (never overwrite or delete existing rows)
            var existingSkus = await db.Parts
                .AsNoTracking()
                .Select(p => p.Sku)
                .ToHashSetAsync(StringComparer.OrdinalIgnoreCase);

            var addedParts = 0;
            foreach (var item in CatalogParts)
            {
                if (existingSkus.Contains(item.Sku))
                    continue;

                if (!catByName.TryGetValue(item.Category, out var category))
                    continue;

                db.Parts.Add(new Part
                {
                    Sku = item.Sku,
                    Name = item.Name,
                    Description = item.Description,
                    CategoryId = category.Id,
                    Brand = item.Brand,
                    OemNumber = item.OemNumber,
                    Price = item.Price,
                    QuantityInStock = item.Stock,
                    WarrantyMonths = item.WarrantyMonths,
                    VehicleMake = item.Make,
                    VehicleModel = item.Model,
                    VehicleYearFrom = item.YearFrom,
                    VehicleYearTo = item.YearTo,
                    ImageUrl = null
                });

                existingSkus.Add(item.Sku);
                addedParts++;
            }

            if (addedParts > 0)
                await db.SaveChangesAsync();

            if (addedCategories > 0 || addedParts > 0)
            {
                logger.LogInformation(
                    "RealCatalogSeeder added {CategoryCount} new categories and {PartCount} new automotive parts.",
                    addedCategories,
                    addedParts);
            }
        }
    }
}
