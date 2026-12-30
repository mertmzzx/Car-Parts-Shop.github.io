import { describe, expect, it } from "vitest";
import {
  formatMoney,
  formatVehicleFitment,
  getStatusMeta,
  formatDateShort,
} from "../utilities/format";

describe("formatMoney", () => {
  it("formats EUR values with two decimal places", () => {
    const out = formatMoney(49.5, "en");
    expect(out).toMatch(/49[.,]50/);
    expect(out).toMatch(/€|EUR/);
  });

  it("handles invalid inputs gracefully as zero", () => {
    const out = formatMoney(NaN, "en");
    expect(out).toMatch(/0[.,]00/);
  });
});

describe("formatVehicleFitment", () => {
  it("formats full make, model, and year range", () => {
    expect(
      formatVehicleFitment({
        vehicleMake: "BMW",
        vehicleModel: "3 Series",
        vehicleYearFrom: 2012,
        vehicleYearTo: 2018,
      })
    ).toBe("BMW 3 Series (2012–2018)");
  });

  it("formats single year cleanly", () => {
    expect(
      formatVehicleFitment({
        vehicleMake: "Audi",
        vehicleModel: "A4",
        vehicleYearFrom: 2020,
        vehicleYearTo: 2020,
      })
    ).toBe("Audi A4 (2020)");
  });

  it("formats open-ended yearFrom and yearTo", () => {
    expect(
      formatVehicleFitment({ vehicleMake: "VW", vehicleModel: "Golf", vehicleYearFrom: 2019 })
    ).toBe("VW Golf (2019+)");
    expect(
      formatVehicleFitment({ vehicleMake: "VW", vehicleModel: "Golf", vehicleYearTo: 2016 })
    ).toBe("VW Golf (≤2016)");
  });

  it("returns null for universal parts without vehicle fields", () => {
    expect(formatVehicleFitment({})).toBeNull();
    expect(formatVehicleFitment(null)).toBeNull();
  });
});

describe("getStatusMeta", () => {
  it("maps standard statuses to expected tones and step indices", () => {
    expect(getStatusMeta("Pending")).toMatchObject({ tone: "warning", stepIndex: 0, cancelled: false });
    expect(getStatusMeta("Processing")).toMatchObject({ tone: "info", stepIndex: 1, cancelled: false });
    expect(getStatusMeta("Shipped")).toMatchObject({ tone: "primary", stepIndex: 2, cancelled: false });
    expect(getStatusMeta("Delivered")).toMatchObject({ tone: "success", stepIndex: 3, cancelled: false });
    expect(getStatusMeta("Cancelled")).toMatchObject({ tone: "danger", stepIndex: -1, cancelled: true });
  });

  it("uses translator function when supplied", () => {
    const fakeT = (k) => `tr:${k}`;
    expect(getStatusMeta("Shipped", fakeT).label).toBe("tr:orderStatus.shipped");
  });
});

describe("formatDateShort", () => {
  it("returns em dash for empty values", () => {
    expect(formatDateShort(null)).toBe("—");
    expect(formatDateShort("")).toBe("—");
  });
});
