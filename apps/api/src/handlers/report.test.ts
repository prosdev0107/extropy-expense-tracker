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

function event(query?: Record<string, string>, path = "/report") {
  return {
    requestContext: { http: { method: "GET", path } },
    rawPath: path,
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
      .mockResolvedValueOnce({ Items: [] })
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

  it("uses custom category names and budgets from categories table", async () => {
    mockSend
      .mockResolvedValueOnce({
        Items: [{ amount: 10, categoryId: "custom-id" }],
      })
      .mockResolvedValueOnce({
        Items: [{ categoryId: "custom-id", name: "My Custom", budget: 50 }],
      })
      .mockResolvedValueOnce({ Items: [] });
    const res = await handler(
      event({ month: "2025-01" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.byCategory[0].categoryName).toBe("My Custom");
    expect(body.byCategory[0].budget).toBe(50);
  });

  it("includes budget for predefined category from BUDGET# rows", async () => {
    mockSend
      .mockResolvedValueOnce({
        Items: [
          { amount: 100, categoryId: "food" },
          { amount: 50, categoryId: "transport" },
        ],
      })
      .mockResolvedValueOnce({ Items: [] })
      .mockResolvedValueOnce({
        Items: [
          { sk: "BUDGET#food", categoryId: "food", budget: 200 },
          { sk: "BUDGET#transport", categoryId: "transport", budget: 80 },
        ],
      });
    const res = await handler(
      event({ month: "2025-01" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    const foodRow = body.byCategory.find((r: { categoryId: string }) => r.categoryId === "food");
    const transportRow = body.byCategory.find((r: { categoryId: string }) => r.categoryId === "transport");
    expect(foodRow?.total).toBe(100);
    expect(foodRow?.budget).toBe(200);
    expect(transportRow?.total).toBe(50);
    expect(transportRow?.budget).toBe(80);
  });

  it("returns 200 when dateFrom and dateTo provided", async () => {
    mockSend
      .mockResolvedValueOnce({ Items: [{ amount: 5, categoryId: "other" }] })
      .mockResolvedValueOnce({ Items: [] })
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

  describe("GET /report/export", () => {
    it("returns 401 when no userId", async () => {
      const auth = await import("../lib/auth");
      vi.mocked(auth.getUserIdFromEvent).mockReturnValueOnce(null as never);
      const res = await handler(
        event({ month: "2025-01" }, "/report/export") as never,
        {} as never,
        () => {}
      );
      expect(res?.statusCode).toBe(401);
    });

    it("returns 400 when no month or date range", async () => {
      const res = await handler(
        event({}, "/report/export") as never,
        {} as never,
        () => {}
      );
      expect(res?.statusCode).toBe(400);
    });

    it("returns 200 with CSV body and attachment headers", async () => {
      mockSend
        .mockResolvedValueOnce({
          Items: [
            { date: "2025-01-15", amount: 10, categoryId: "food", description: "Lunch" },
            { date: "2025-01-16", amount: 20, categoryId: "transport", description: "" },
          ],
        })
        .mockResolvedValueOnce({ Items: [] });
      const res = await handler(
        event({ month: "2025-01" }, "/report/export") as never,
        {} as never,
        () => {}
      );
      expect(res?.statusCode).toBe(200);
      expect((res as { headers?: Record<string, string> }).headers?.["Content-Type"]).toContain("text/csv");
      expect((res as { headers?: Record<string, string> }).headers?.["Content-Disposition"]).toContain("attachment");
      const body = (res as { body: string }).body;
      expect(body).toContain("Date,Amount,Category,Description");
      expect(body).toContain("2025-01-15,10,Food,Lunch");
      expect(body).toContain("2025-01-16,20,Transport,");
    });

    it("escapes description with commas and quotes in CSV", async () => {
      mockSend
        .mockResolvedValueOnce({
          Items: [
            { date: "2025-01-01", amount: 5, categoryId: "other", description: 'Coffee "special"' },
          ],
        })
        .mockResolvedValueOnce({ Items: [] });
      const res = await handler(
        event({ month: "2025-01" }, "/report/export") as never,
        {} as never,
        () => {}
      );
      expect(res?.statusCode).toBe(200);
      const body = (res as { body: string }).body;
      expect(body).toContain('"Coffee ""special"""');
    });
  });

  describe("GET /report/trends", () => {
    it("returns 401 when no userId", async () => {
      const auth = await import("../lib/auth");
      vi.mocked(auth.getUserIdFromEvent).mockReturnValueOnce(null as never);
      const res = await handler(
        event({ months: "6" }, "/report/trends") as never,
        {} as never,
        () => {}
      );
      expect(res?.statusCode).toBe(401);
    });

    it("returns 200 with points array (monthly totals)", async () => {
      mockSend.mockResolvedValueOnce({
        Items: [
          { amount: 100, sk: "EXPENSE#2025-01-15#abc" },
          { amount: 50, sk: "EXPENSE#2025-01-20#def" },
          { amount: 75, sk: "EXPENSE#2025-02-01#ghi" },
        ],
      });
      const res = await handler(
        event({ months: "6" }, "/report/trends") as never,
        {} as never,
        () => {}
      );
      expect(res?.statusCode).toBe(200);
      const body = JSON.parse((res as { body: string }).body);
      expect(Array.isArray(body.points)).toBe(true);
      expect(body.points.length).toBeGreaterThan(0);
      body.points.forEach((p: { month: string; total: number }) => {
        expect(p).toHaveProperty("month");
        expect(p).toHaveProperty("total");
        expect(typeof p.total).toBe("number");
      });
      const jan = body.points.find((p: { month: string }) => p.month === "2025-01");
      if (jan) expect(jan.total).toBe(150);
      const feb = body.points.find((p: { month: string }) => p.month === "2025-02");
      if (feb) expect(feb.total).toBe(75);
    });

    it("accepts months query param and caps at 24", async () => {
      mockSend.mockResolvedValueOnce({ Items: [] });
      const res = await handler(
        event({ months: "48" }, "/report/trends") as never,
        {} as never,
        () => {}
      );
      expect(res?.statusCode).toBe(200);
      const body = JSON.parse((res as { body: string }).body);
      expect(body.points.length).toBeLessThanOrEqual(24);
    });
  });
});
