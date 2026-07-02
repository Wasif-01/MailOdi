import { describe, expect, it } from "vitest";
import { getBoundedIntegerParam } from "@/lib/api-helpers";

describe("getBoundedIntegerParam", () => {
  it("returns the default for missing or invalid values", () => {
    expect(getBoundedIntegerParam({ value: null, defaultValue: 10, min: 1, max: 25 })).toBe(10);
    expect(getBoundedIntegerParam({ value: "abc", defaultValue: 10, min: 1, max: 25 })).toBe(10);
  });

  it("clamps values inside the configured bounds", () => {
    expect(getBoundedIntegerParam({ value: "0", defaultValue: 10, min: 1, max: 25 })).toBe(1);
    expect(getBoundedIntegerParam({ value: "200", defaultValue: 10, min: 1, max: 25 })).toBe(25);
  });

  it("floors decimal values", () => {
    expect(getBoundedIntegerParam({ value: "7.9", defaultValue: 10, min: 1, max: 25 })).toBe(7);
  });
});