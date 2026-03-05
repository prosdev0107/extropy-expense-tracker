import { describe, it, expect, vi, beforeEach } from "vitest";
import * as dynamo from "../lib/dynamo";
import { handler } from "./expenses";

const mockSend = vi.fn();
vi.mock("../lib/dynamo", () => ({
  getTableNames: vi.fn(() => ({
    users: "",
    expenses: "expenses-table",
    categories: "",
  })),
  docClient: { send: (...args: unknown[]) => mockSend(...args) },
}));

vi.mock("../lib/auth", () => ({
  getUserIdFromEvent: vi.fn(() => "user-1"),
  parseBody: vi.fn((event: { body?: string }) =>
    event.body ? JSON.parse(event.body) : null
  ),
}));

function event(
  method: string,
  path: string,
  opts?: { id?: string; body?: object; query?: Record<string, string> }
) {
  const pathParams = opts?.id ? { id: opts.id } : undefined;
  return {
    requestContext: { http: { method, path } },
    rawPath: path,
    pathParameters: pathParams,
    queryStringParameters: opts?.query,
    body: opts?.body ? JSON.stringify(opts.body) : undefined,
  };
}

describe("expenses handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(dynamo.getTableNames).mockReturnValue({
      users: "",
      expenses: "expenses-table",
      categories: "",
    });
  });

  it("returns 401 when no userId", async () => {
    const auth = await import("../lib/auth");
    vi.mocked(auth.getUserIdFromEvent).mockReturnValueOnce(null as never);
    const res = await handler(
      event("GET", "/expenses") as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(401);
  });

  it("returns badRequest when expenses table missing", async () => {
    vi.mocked(dynamo.getTableNames).mockReturnValueOnce({
      users: "",
      expenses: "",
      categories: "",
    });
    const res = await handler(
      event("GET", "/expenses") as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });

  it("GET /expenses returns list", async () => {
    mockSend.mockResolvedValue({
      Items: [
        {
          userId: "user-1",
          sk: "EXPENSE#2025-01-01#e1",
          expenseId: "e1",
          amount: 10,
          categoryId: "food",
          date: "2025-01-01",
        },
      ],
    });
    const res = await handler(
      event("GET", "/expenses") as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.items).toHaveLength(1);
    expect(body.items[0].amount).toBe(10);
  });

  it("GET /expenses with dateFrom and dateTo", async () => {
    mockSend.mockResolvedValue({ Items: [] });
    await handler(
      event("GET", "/expenses", {
        query: { dateFrom: "2025-01-01", dateTo: "2025-01-31" },
      }) as never,
      {} as never,
      () => {}
    );
    expect(mockSend).toHaveBeenCalled();
    const call = mockSend.mock.calls[0][0];
    expect(call.input.KeyConditionExpression).toContain("BETWEEN");
  });

  it("GET /expenses filters by categoryId", async () => {
    mockSend.mockResolvedValue({
      Items: [
        { userId: "u", sk: "EXPENSE#2025-01-01#a", expenseId: "a", amount: 10, categoryId: "food", date: "2025-01-01" },
        { userId: "u", sk: "EXPENSE#2025-01-02#b", expenseId: "b", amount: 20, categoryId: "transport", date: "2025-01-02" },
      ],
    });
    const res = await handler(
      event("GET", "/expenses", { query: { categoryId: "food" } }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.items).toHaveLength(1);
    expect(body.items[0].categoryId).toBe("food");
  });

  it("POST /expenses creates expense", async () => {
    mockSend.mockResolvedValue(undefined);
    const res = await handler(
      event("POST", "/expenses", {
        body: {
          amount: 50,
          categoryId: "food",
          date: "2025-01-15",
        },
      }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(201);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.amount).toBe(50);
    expect(body.date).toBe("2025-01-15");
  });

  it("POST /expenses returns badRequest when validation fails", async () => {
    const res = await handler(
      event("POST", "/expenses", {
        body: { amount: -1, categoryId: "x", date: "2025-01-01" },
      }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });

  it("GET /expenses/:id returns 200 when found", async () => {
    mockSend.mockResolvedValue({
      Items: [
        {
          expenseId: "e1",
          userId: "user-1",
          sk: "EXPENSE#2025-01-01#e1",
          amount: 10,
          categoryId: "food",
          date: "2025-01-01",
        },
      ],
    });
    const res = await handler(
      event("GET", "/expenses", { id: "e1" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
  });

  it("GET /expenses/:id returns 404 when not found", async () => {
    mockSend.mockResolvedValue({ Items: [] });
    const res = await handler(
      event("GET", "/expenses", { id: "none" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(404);
  });

  it("DELETE /expenses/:id returns 204", async () => {
    mockSend
      .mockResolvedValueOnce({
        Items: [
          {
            userId: "user-1",
            sk: "EXPENSE#2025-01-01#e1",
            expenseId: "e1",
          },
        ],
      })
      .mockResolvedValueOnce(undefined);
    const res = await handler(
      event("DELETE", "/expenses", { id: "e1" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(204);
  });

  it("PUT /expenses/:id updates and returns 200", async () => {
    const existing = {
      userId: "user-1",
      sk: "EXPENSE#2025-01-01#e1",
      expenseId: "e1",
      amount: 10,
      description: "",
      categoryId: "food",
      date: "2025-01-01",
    };
    mockSend
      .mockResolvedValueOnce({ Items: [existing] })
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined);
    const res = await handler(
      event("PUT", "/expenses", {
        id: "e1",
        body: { amount: 20, date: "2025-01-02" },
      }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.amount).toBe(20);
    expect(body.date).toBe("2025-01-02");
    expect(mockSend).toHaveBeenCalledTimes(3);
  });

  it("PUT /expenses/:id without date uses parseSk from existing sk", async () => {
    const existing = {
      userId: "user-1",
      sk: "EXPENSE#2025-01-15#e2",
      expenseId: "e2",
      amount: 5,
      description: "",
      categoryId: "other",
      date: "2025-01-15",
    };
    mockSend
      .mockResolvedValueOnce({ Items: [existing] })
      .mockResolvedValueOnce(undefined);
    const res = await handler(
      event("PUT", "/expenses", { id: "e2", body: { amount: 15 } }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.date).toBe("2025-01-15");
  });

  it("PUT /expenses/:id returns badRequest when existing sk invalid and no date", async () => {
    mockSend.mockResolvedValueOnce({
      Items: [
        {
          userId: "user-1",
          sk: "INVALID",
          expenseId: "e3",
          amount: 1,
          categoryId: "other",
          date: "2025-01-01",
        },
      ],
    });
    const res = await handler(
      event("PUT", "/expenses", { id: "e3", body: { amount: 2 } }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
    expect(JSON.parse((res as { body: string }).body).error).toContain("date");
  });

  it("returns badRequest for unknown route", async () => {
    const res = await handler(
      event("PATCH", "/expenses") as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });
});
