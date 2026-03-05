import { describe, it, expect } from "vitest";
import { validateExpenseCreateBody } from "./expense-validation";

describe("validateExpenseCreateBody", () => {
  it("accepts valid body", () => {
    const result = validateExpenseCreateBody({
      amount: 10.5,
      categoryId: "cat1",
      date: "2025-03-01",
      description: "food",
    });
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data.amount).toBe(10.5);
      expect(result.data.categoryId).toBe("cat1");
      expect(result.data.date).toBe("2025-03-01");
      expect(result.data.description).toBe("food");
    }
  });

  it("accepts amount as string number", () => {
    const result = validateExpenseCreateBody({
      amount: "25",
      categoryId: "c1",
      date: "2025-01-15",
    });
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data.amount).toBe(25);
    }
  });

  it("rejects missing amount", () => {
    const result = validateExpenseCreateBody({
      categoryId: "c1",
      date: "2025-01-01",
    });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.error).toContain("required");
    }
  });

  it("rejects missing categoryId", () => {
    const result = validateExpenseCreateBody({
      amount: 5,
      date: "2025-01-01",
    });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.error).toContain("required");
    }
  });

  it("rejects missing date", () => {
    const result = validateExpenseCreateBody({
      amount: 5,
      categoryId: "c1",
    });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.error).toContain("required");
    }
  });

  it("rejects negative amount", () => {
    const result = validateExpenseCreateBody({
      amount: -1,
      categoryId: "c1",
      date: "2025-01-01",
    });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.error).toContain("non-negative");
    }
  });

  it("rejects NaN amount", () => {
    const result = validateExpenseCreateBody({
      amount: NaN,
      categoryId: "c1",
      date: "2025-01-01",
    });
    expect(result.valid).toBe(false);
  });

  it("rejects null or non-object body", () => {
    expect(validateExpenseCreateBody(null).valid).toBe(false);
    expect(validateExpenseCreateBody(undefined).valid).toBe(false);
    expect(validateExpenseCreateBody("string").valid).toBe(false);
  });

  it("slices date to 10 chars", () => {
    const result = validateExpenseCreateBody({
      amount: 1,
      categoryId: "c1",
      date: "2025-03-01T00:00:00Z",
    });
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data.date).toBe("2025-03-01");
    }
  });

  it("accepts amount 0", () => {
    const result = validateExpenseCreateBody({
      amount: 0,
      categoryId: "c1",
      date: "2025-01-01",
    });
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.data.amount).toBe(0);
  });

  it("rejects amount Infinity", () => {
    const result = validateExpenseCreateBody({
      amount: Infinity,
      categoryId: "c1",
      date: "2025-01-01",
    });
    expect(result.valid).toBe(false);
  });

  it("rejects empty string categoryId", () => {
    const result = validateExpenseCreateBody({
      amount: 1,
      categoryId: "",
      date: "2025-01-01",
    });
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.error).toContain("required");
  });

  it("rejects empty string date", () => {
    const result = validateExpenseCreateBody({
      amount: 1,
      categoryId: "c1",
      date: "",
    });
    expect(result.valid).toBe(false);
  });

  it("accepts numeric categoryId (coerced to string)", () => {
    const result = validateExpenseCreateBody({
      amount: 1,
      categoryId: 123 as unknown as string,
      date: "2025-01-01",
    });
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.data.categoryId).toBe("123");
  });

  it("rejects amount that parses to NaN", () => {
    const result = validateExpenseCreateBody({
      amount: "not-a-number",
      categoryId: "c1",
      date: "2025-01-01",
    });
    expect(result.valid).toBe(false);
  });
});
