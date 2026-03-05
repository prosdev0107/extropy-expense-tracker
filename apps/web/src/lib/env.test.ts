import { describe, it, expect } from "vitest";
import { getApiUrl } from "./env";

describe("getApiUrl", () => {
  it("returns a non-empty URL without trailing slash", () => {
    const url = getApiUrl();
    expect(typeof url).toBe("string");
    expect(url.length).toBeGreaterThan(0);
    expect(url).not.toMatch(/\/$/);
    expect(url).toMatch(/^https?:\/\//);
  });

  it("returns URL without trailing slash when default", () => {
    const url = getApiUrl();
    expect(url.endsWith("/")).toBe(false);
  });

  it("returns VITE_API_URL without trailing slash when set", () => {
    expect(getApiUrl({ VITE_API_URL: "https://api.example.com" })).toBe("https://api.example.com");
    expect(getApiUrl({ VITE_API_URL: "https://api.example.com/" })).toBe("https://api.example.com");
  });

  it("returns default when VITE_API_URL is empty or not string", () => {
    expect(getApiUrl({})).toBe("http://localhost:3000");
    expect(getApiUrl({ VITE_API_URL: "" })).toBe("http://localhost:3000");
  });
});
