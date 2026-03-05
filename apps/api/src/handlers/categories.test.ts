import { describe, it, expect, vi, beforeEach } from "vitest";
import * as dynamo from "../lib/dynamo";
import { handler } from "./categories";

const mockSend = vi.fn();
vi.mock("../lib/dynamo", () => ({
  getTableNames: vi.fn(() => ({
    users: "",
    expenses: "",
    categories: "categories-table",
  })),
  docClient: { send: (...args: unknown[]) => mockSend(...args) },
}));

vi.mock("../lib/auth", () => ({
  getUserIdFromEvent: vi.fn(() => "user-1"),
  parseBody: vi.fn((event: { body?: string }) =>
    event.body ? JSON.parse(event.body) : null
  ),
}));

function event(method: string, path: string, opts?: { id?: string; body?: object }) {
  return {
    requestContext: { http: { method, path } },
    rawPath: path,
    pathParameters: opts?.id ? { id: opts.id } : undefined,
    body: opts?.body ? JSON.stringify(opts.body) : undefined,
  };
}

describe("categories handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(dynamo.getTableNames).mockReturnValue({
      users: "",
      expenses: "",
      categories: "categories-table",
    });
  });

  it("returns 401 when no userId", async () => {
    const auth = await import("../lib/auth");
    vi.mocked(auth.getUserIdFromEvent).mockReturnValueOnce(null as never);
    const res = await handler(
      event("GET", "/categories") as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(401);
  });

  it("returns badRequest when categories table missing", async () => {
    vi.mocked(dynamo.getTableNames).mockReturnValueOnce({
      users: "",
      expenses: "",
      categories: "",
    });
    const res = await handler(
      event("GET", "/categories") as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });

  it("GET /categories returns predefined + custom with budgets", async () => {
    mockSend
      .mockResolvedValueOnce({
        Items: [
          { sk: "CATEGORY#custom-1", categoryId: "custom-1", name: "Custom", isCustom: true, budget: 100 },
          { sk: "CATEGORY#no-id-cat", name: "ParsedId", isCustom: true },
        ],
      })
      .mockResolvedValueOnce({
        Items: [{ sk: "BUDGET#food", categoryId: "food", budget: 500 }],
      });
    const res = await handler(
      event("GET", "/categories") as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.items.length).toBeGreaterThan(7);
    const custom = body.items.find((c: { id: string }) => c.id === "custom-1");
    expect(custom?.name).toBe("Custom");
    expect(custom?.budget).toBe(100);
    const food = body.items.find((c: { id: string }) => c.id === "food");
    expect(food?.budget).toBe(500);
    const parsed = body.items.find((c: { name: string }) => c.name === "ParsedId");
    expect(parsed?.id).toBe("no-id-cat");
  });

  it("POST /categories creates custom category", async () => {
    mockSend.mockResolvedValue(undefined);
    const res = await handler(
      event("POST", "/categories", { body: { name: "My Category" } }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(201);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.name).toBe("My Category");
  });

  it("POST /categories returns badRequest when name missing", async () => {
    const res = await handler(
      event("POST", "/categories", { body: {} }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });

  it("POST /categories with budget creates custom category with budget", async () => {
    mockSend.mockResolvedValue(undefined);
    const res = await handler(
      event("POST", "/categories", { body: { name: "Groceries", budget: 400 } }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(201);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.name).toBe("Groceries");
    expect(body.budget).toBe(400);
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          Item: expect.objectContaining({ budget: 400, name: "Groceries" }),
        }),
      })
    );
  });

  it("PUT /categories/:id (custom) with budget updates budget and returns 200", async () => {
    const existing = {
      userId: "user-1",
      sk: "CATEGORY#cat-1",
      categoryId: "cat-1",
      name: "Old",
      isCustom: true,
    };
    mockSend
      .mockResolvedValueOnce({ Item: existing })
      .mockResolvedValueOnce(undefined);
    const res = await handler(
      event("PUT", "/categories/cat-1", { id: "cat-1", body: { name: "Old", budget: 200 } }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.budget).toBe(200);
    expect(mockSend).toHaveBeenLastCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          Item: expect.objectContaining({ budget: 200 }),
        }),
      })
    );
  });

  it("PUT /categories/:id (predefined) with no body returns badRequest", async () => {
    const res = await handler(
      event("PUT", "/categories/food", { id: "food", body: {} }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });

  it("PUT /categories/:id updates custom category and returns 200", async () => {
    const existing = {
      userId: "user-1",
      sk: "CATEGORY#cat-1",
      categoryId: "cat-1",
      name: "Old",
      isCustom: true,
    };
    mockSend
      .mockResolvedValueOnce({ Item: existing })
      .mockResolvedValueOnce(undefined);
    const res = await handler(
      event("PUT", "/categories/cat-1", { id: "cat-1", body: { name: "New Name" } }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.name).toBe("New Name");
  });

  it("PUT /categories/:id (predefined) sets budget and returns 200", async () => {
    mockSend.mockResolvedValue(undefined);
    const res = await handler(
      event("PUT", "/categories/food", { id: "food", body: { budget: 300 } }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.id).toBe("food");
    expect(body.name).toBe("Food");
    expect(body.budget).toBe(300);
  });

  it("PUT /categories/:id returns 404 when not found", async () => {
    mockSend.mockResolvedValue({ Item: undefined });
    const res = await handler(
      event("PUT", "/categories/none", { id: "none", body: { name: "X" } }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(404);
  });

  it("returns badRequest for unknown route", async () => {
    const res = await handler(
      event("DELETE", "/categories") as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });
});
