import { describe, it, expect } from "vitest";
import {
  isValidEmail,
  validateRegisterInput,
  validateLoginInput,
} from "./auth-validation";

describe("isValidEmail", () => {
  it("accepts valid emails", () => {
    expect(isValidEmail("a@b.com")).toBe(true);
    expect(isValidEmail("user@example.co.uk")).toBe(true);
    expect(isValidEmail("x+y@domain.org")).toBe(true);
  });

  it("rejects invalid emails", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("no-at")).toBe(false);
    expect(isValidEmail("@nodomain.com")).toBe(false);
    expect(isValidEmail("no-tld@domain")).toBe(false);
    expect(isValidEmail("a@.com")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
    expect(isValidEmail("a b@c.com")).toBe(false);
  });
});

describe("validateRegisterInput", () => {
  it("accepts valid input", () => {
    const r = validateRegisterInput({
      email: "a@b.com",
      password: "password123",
    });
    expect(r.valid).toBe(true);
    if (r.valid) expect(r.email).toBe("a@b.com");
  });

  it("accepts when confirmPassword matches", () => {
    const r = validateRegisterInput({
      email: "x@y.com",
      password: "secret123",
      confirmPassword: "secret123",
    });
    expect(r.valid).toBe(true);
  });

  it("rejects null or non-object body", () => {
    expect(validateRegisterInput(null).valid).toBe(false);
    expect(validateRegisterInput(undefined).valid).toBe(false);
    expect(validateRegisterInput("x").valid).toBe(false);
  });

  it("rejects missing email", () => {
    const r = validateRegisterInput({ password: "password123" });
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.error).toContain("required");
  });

  it("rejects missing password", () => {
    const r = validateRegisterInput({ email: "a@b.com" });
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.error).toContain("required");
  });

  it("rejects password shorter than 8", () => {
    const r = validateRegisterInput({
      email: "a@b.com",
      password: "short",
    });
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.error).toContain("8 characters");
  });

  it("rejects when confirmPassword does not match", () => {
    const r = validateRegisterInput({
      email: "a@b.com",
      password: "password123",
      confirmPassword: "other",
    });
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.error).toContain("do not match");
  });

  it("accepts when confirmPassword is undefined (optional)", () => {
    const r = validateRegisterInput({
      email: "a@b.com",
      password: "password123",
      confirmPassword: undefined,
    });
    expect(r.valid).toBe(true);
  });

  it("rejects invalid email format", () => {
    const r = validateRegisterInput({
      email: "not-an-email",
      password: "password123",
    });
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.error).toContain("Invalid email");
  });

  it("normalizes email to lowercase", () => {
    const r = validateRegisterInput({
      email: "  User@Example.COM  ",
      password: "password123",
    });
    expect(r.valid).toBe(true);
    if (r.valid) expect(r.email).toBe("user@example.com");
  });

  it("rejects email that is only whitespace after trim", () => {
    const r = validateRegisterInput({
      email: "   ",
      password: "password123",
    });
    expect(r.valid).toBe(false);
  });
});

describe("validateLoginInput", () => {
  it("accepts valid input", () => {
    const r = validateLoginInput({
      email: "a@b.com",
      password: "any",
    });
    expect(r.valid).toBe(true);
    if (r.valid) expect(r.email).toBe("a@b.com");
  });

  it("rejects null or non-object body", () => {
    expect(validateLoginInput(null).valid).toBe(false);
    expect(validateLoginInput(undefined).valid).toBe(false);
  });

  it("rejects missing email", () => {
    const r = validateLoginInput({ password: "x" });
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.error).toContain("required");
  });

  it("rejects missing password", () => {
    const r = validateLoginInput({ email: "a@b.com" });
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.error).toContain("required");
  });

  it("normalizes email to lowercase", () => {
    const r = validateLoginInput({
      email: "  User@Example.COM  ",
      password: "p",
    });
    expect(r.valid).toBe(true);
    if (r.valid) expect(r.email).toBe("user@example.com");
  });

  it("rejects empty string email after trim", () => {
    const r = validateLoginInput({
      email: "   ",
      password: "p",
    });
    expect(r.valid).toBe(false);
  });
});
