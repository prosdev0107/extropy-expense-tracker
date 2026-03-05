import { describe, it, expect } from "vitest";
import { PREDEFINED_CATEGORIES } from "./predefined-categories";

describe("predefined-categories", () => {
  it("exports non-empty array of categories with required fields", () => {
    expect(PREDEFINED_CATEGORIES.length).toBeGreaterThan(0);
    for (const cat of PREDEFINED_CATEGORIES) {
      expect(cat.id).toBeDefined();
      expect(typeof cat.id).toBe("string");
      expect(cat.name).toBeDefined();
      expect(typeof cat.name).toBe("string");
      expect(cat.isCustom).toBe(false);
    }
  });

  it("includes expected category ids", () => {
    const ids = PREDEFINED_CATEGORIES.map((c) => c.id);
    expect(ids).toContain("food");
    expect(ids).toContain("transport");
    expect(ids).toContain("other");
  });
});
