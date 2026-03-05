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

  it("GET /categories returns predefined + custom", async () => {
    mockSend.mockResolvedValue({
      Items: [
        {
          sk: "CATEGORY#custom-1",
          categoryId: "custom-1",
          name: "Custom",
          isCustom: true,
        },
        {
          sk: "CATEGORY#no-id-cat",
          name: "ParsedId",
          isCustom: true,
        },
      ],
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

  it("PUT /categories/:id updates and returns 200", async () => {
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
      event("PUT", "/categories", {
        id: "cat-1",
        body: { name: "New Name" },
      }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.name).toBe("New Name");
  });

  it("PUT /categories/:id returns 404 when not found", async () => {
    mockSend.mockResolvedValue({ Item: undefined });
    const res = await handler(
      event("PUT", "/categories", { id: "none", body: { name: "X" } }) as never,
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
