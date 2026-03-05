import { describe, it, expect, vi, beforeEach } from "vitest";
import * as dynamo from "../lib/dynamo";
import { handler } from "./report";

const mockSend = vi.fn();
vi.mock("../lib/dynamo", () => ({
  getTableNames: vi.fn(() => ({
    users: "",
    expenses: "expenses-table",
    categories: "categories-table",
  })),
  docClient: { send: (...args: unknown[]) => mockSend(...args) },
}));

vi.mock("../lib/auth", () => ({
  getUserIdFromEvent: vi.fn(() => "user-1"),
}));

function event(query?: Record<string, string>) {
  return {
    requestContext: { http: { method: "GET", path: "/report" } },
    queryStringParameters: query,
  };
}

describe("report handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(dynamo.getTableNames).mockReturnValue({
      users: "",
      expenses: "expenses-table",
      categories: "categories-table",
    });
  });

  it("returns 401 when no userId", async () => {
    const auth = await import("../lib/auth");
    vi.mocked(auth.getUserIdFromEvent).mockReturnValueOnce(null as never);
    const res = await handler(event() as never, {} as never, () => {});
    expect(res?.statusCode).toBe(401);
  });

  it("returns badRequest when month invalid", async () => {
    const res = await handler(
      event({ month: "invalid" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });

  it("returns badRequest when no month or date range", async () => {
    const res = await handler(event({}) as never, {} as never, () => {});
    expect(res?.statusCode).toBe(400);
  });

  it("returns 200 with totals when month provided", async () => {
    mockSend
      .mockResolvedValueOnce({
        Items: [
          { amount: 10, categoryId: "food" },
          { amount: 20, categoryId: "transport" },
        ],
      })
      .mockResolvedValueOnce({ Items: [] });
    const res = await handler(
      event({ month: "2025-01" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.total).toBe(30);
    expect(body.byCategory).toHaveLength(2);
  });

  it("uses custom category names from categories table", async () => {
    mockSend
      .mockResolvedValueOnce({
        Items: [{ amount: 10, categoryId: "custom-id" }],
      })
      .mockResolvedValueOnce({
        Items: [{ categoryId: "custom-id", name: "My Custom" }],
      });
    const res = await handler(
      event({ month: "2025-01" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.byCategory[0].categoryName).toBe("My Custom");
  });

  it("returns 200 when dateFrom and dateTo provided", async () => {
    mockSend
      .mockResolvedValueOnce({ Items: [{ amount: 5, categoryId: "other" }] })
      .mockResolvedValueOnce({ Items: [] });
    const res = await handler(
      event({ dateFrom: "2025-01-01", dateTo: "2025-01-31" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.total).toBe(5);
  });

  it("returns badRequest when expenses table missing", async () => {
    vi.mocked(dynamo.getTableNames).mockReturnValueOnce({
      users: "",
      expenses: "",
      categories: "",
    });
    const res = await handler(
      event({ month: "2025-01" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });
});
