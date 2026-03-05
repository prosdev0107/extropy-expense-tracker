import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  authApi,
  expensesApi,
  categoriesApi,
  reportApi,
  aiApi,
  whenUnauthorized,
} from "./api";

function mockFetchOk(body: unknown) {
  return vi.fn(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      text: () => Promise.resolve(body ? JSON.stringify(body) : ""),
    } as Response)
  );
}

describe("api client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("sends Authorization header when token provided", async () => {
    const fetchSpy = vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        text: () => Promise.resolve("{}"),
      } as Response)
    );
    vi.stubGlobal("fetch", fetchSpy);
    await expensesApi.list({}, "my-token");
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer my-token",
        }),
      })
    );
  });

  it("returns networkError when fetch throws", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("network")))
    );
    const result = await authApi.login("a@b.com", "password");
    expect(result.error).toBeDefined();
    expect(result.error?.networkError).toBe(true);
    expect(result.error?.error).toContain("Network error");
    expect(result.error?.status).toBe(0);
    expect(result.data).toBeUndefined();
  });

  it("returns 401 and error message when response is 401 with body", async () => {
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve({
        ok: false,
        status: 401,
        text: () => Promise.resolve(JSON.stringify({ error: "Invalid token" })),
      } as Response)
    ));
    const result = await authApi.login("a@b.com", "password");
    expect(result.error).toBeDefined();
    expect(result.error?.status).toBe(401);
    expect(result.error?.error).toBe("Invalid token");
    expect(result.error?.networkError).toBeUndefined();
    expect(result.data).toBeUndefined();
  });

  it("returns error with statusText when response is 4xx and body has no error key", async () => {
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve({
        ok: false,
        status: 403,
        statusText: "Forbidden",
        text: () => Promise.resolve("Forbidden"),
      } as Response)
    ));
    const result = await authApi.login("a@b.com", "password");
    expect(result.error).toBeDefined();
    expect(result.error?.status).toBe(403);
    expect(result.error?.error).toBe("Forbidden");
    expect(result.data).toBeUndefined();
  });

  it("returns data when response is 200 with JSON body", async () => {
    const body = {
      token: "jwt-xyz",
      user: { id: "u1", email: "a@b.com" },
    };
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        text: () => Promise.resolve(JSON.stringify(body)),
      } as Response)
    ));
    const result = await authApi.login("a@b.com", "password");
    expect(result.error).toBeUndefined();
    expect(result.data).toEqual(body);
  });

  it("returns data when response is 200 with empty body", async () => {
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        text: () => Promise.resolve(""),
      } as Response)
    ));
    const result = await authApi.login("a@b.com", "password");
    expect(result.error).toBeUndefined();
    expect(result.data).toBeNull();
  });

  it("returns data null when response is 200 but body is invalid JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        text: () => Promise.resolve("not json"),
      } as Response)
    ));
    const result = await authApi.login("a@b.com", "password");
    expect(result.error).toBeUndefined();
    expect(result.data).toBeNull();
  });

  it("authApi.register calls /auth/register with body", async () => {
    vi.stubGlobal("fetch", mockFetchOk({ token: "jwt", user: { id: "1", email: "a@b.com" } }));
    const result = await authApi.register("a@b.com", "pass", "pass");
    expect(result.data?.token).toBe("jwt");
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/auth/register"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("expensesApi.list builds query params", async () => {
    vi.stubGlobal("fetch", mockFetchOk({ items: [] }));
    await expensesApi.list(
      { dateFrom: "2025-01-01", dateTo: "2025-01-31", categoryId: "food" },
      "t"
    );
    const url = (fetch as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(url).toContain("dateFrom=2025-01-01");
    expect(url).toContain("dateTo=2025-01-31");
    expect(url).toContain("categoryId=food");
  });

  it("expensesApi.list with no params has no query string", async () => {
    vi.stubGlobal("fetch", mockFetchOk({ items: [] }));
    await expensesApi.list({}, "t");
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/expenses"),
      expect.any(Object)
    );
    expect((fetch as ReturnType<typeof vi.fn>).mock.calls[0][0]).not.toContain("?");
  });

  it("expensesApi.get, create, update, delete call correct paths", async () => {
    vi.stubGlobal("fetch", mockFetchOk(null));
    await expensesApi.get("e1", "t");
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/expenses/e1"), expect.any(Object));
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mockFetchOk({ expenseId: "e2", amount: 10, categoryId: "f", date: "2025-01-01" }));
    await expensesApi.create({ amount: 10, categoryId: "f", date: "2025-01-01" }, "t");
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/expenses"),
      expect.objectContaining({ method: "POST" })
    );
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mockFetchOk({}));
    await expensesApi.update("e3", { amount: 20 }, "t");
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/expenses/e3"),
      expect.objectContaining({ method: "PUT" })
    );
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mockFetchOk(null));
    await expensesApi.delete("e4", "t");
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/expenses/e4"),
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("categoriesApi.list, create, update call request", async () => {
    vi.stubGlobal("fetch", mockFetchOk({ items: [] }));
    await categoriesApi.list("t");
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/categories"), expect.any(Object));
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mockFetchOk({ id: "c1", name: "Cat" }));
    await categoriesApi.create({ name: "Cat" }, "t");
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/categories"),
      expect.objectContaining({ method: "POST" })
    );
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mockFetchOk({ id: "c2", name: "Updated" }));
    await categoriesApi.update("c2", { name: "Updated" }, "t");
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/categories/c2"),
      expect.objectContaining({ method: "PUT" })
    );
  });

  it("reportApi.get builds query", async () => {
    vi.stubGlobal("fetch", mockFetchOk({ total: 0, byCategory: [] }));
    await reportApi.get({ month: "2025-01" }, "t");
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("month=2025-01"),
      expect.any(Object)
    );
    vi.clearAllMocks();
    await reportApi.get({ dateFrom: "2025-01-01", dateTo: "2025-01-31" }, "t");
    const url = (fetch as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(url).toContain("dateFrom=2025-01-01");
    expect(url).toContain("dateTo=2025-01-31");
  });

  it("aiApi.chat calls /ai/chat with message", async () => {
    vi.stubGlobal("fetch", mockFetchOk({ reply: "Hello" }));
    const result = await aiApi.chat("Hi", "t");
    expect(result.data?.reply).toBe("Hello");
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/ai/chat"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ message: "Hi" }),
      })
    );
  });
});

describe("whenUnauthorized", () => {
  it("returns true and calls logout and navigate when err.status is 401", () => {
    const logout = vi.fn();
    const navigate = vi.fn();
    expect(whenUnauthorized({ status: 401 }, logout, navigate)).toBe(true);
    expect(logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("/login", { replace: true, state: { sessionExpired: true } });
  });

  it("returns false when err is undefined or status is not 401", () => {
    const logout = vi.fn();
    const navigate = vi.fn();
    expect(whenUnauthorized(undefined, logout, navigate)).toBe(false);
    expect(whenUnauthorized({ status: 403 }, logout, navigate)).toBe(false);
    expect(logout).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});
