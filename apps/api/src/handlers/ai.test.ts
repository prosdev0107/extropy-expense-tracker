import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as dynamo from "../lib/dynamo";
import { handler } from "./ai";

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
  parseBody: vi.fn((event: { body?: string }) =>
    event.body ? JSON.parse(event.body) : null
  ),
}));

const mockCreate = vi.fn();
vi.mock("openai", () => ({
  default: vi.fn(() => ({
    chat: {
      completions: {
        create: mockCreate,
      },
    },
  })),
}));

function event(body?: object) {
  return {
    requestContext: { http: { method: "POST", path: "/ai/chat" } },
    body: body ? JSON.stringify(body) : undefined,
  };
}

describe("ai handler", () => {
  const origEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(dynamo.getTableNames).mockReturnValue({
      users: "",
      expenses: "expenses-table",
      categories: "categories-table",
    });
    process.env.OPENAI_API_KEY = "sk-test";
  });

  afterEach(() => {
    process.env = origEnv;
  });

  it("returns badRequest when method is not POST", async () => {
    const res = await handler(
      {
        ...event({ message: "hi" }),
        requestContext: { http: { method: "GET", path: "/ai/chat" } },
      } as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });

  it("returns 401 when no userId", async () => {
    const auth = await import("../lib/auth");
    vi.mocked(auth.getUserIdFromEvent).mockReturnValueOnce(null as never);
    const res = await handler(event({ message: "hi" }) as never, {} as never, () => {});
    expect(res?.statusCode).toBe(401);
  });

  it("returns badRequest when message missing", async () => {
    const res = await handler(event({}) as never, {} as never, () => {});
    expect(res?.statusCode).toBe(400);
  });

  it("returns serviceUnavailable when OPENAI_API_KEY missing", async () => {
    delete process.env.OPENAI_API_KEY;
    const res = await handler(event({ message: "hi" }) as never, {} as never, () => {});
    expect(res?.statusCode).toBe(502);
  });

  it("returns serviceUnavailable when expenses table missing", async () => {
    vi.mocked(dynamo.getTableNames).mockReturnValueOnce({
      users: "",
      expenses: "",
      categories: "",
    });
    const res = await handler(event({ message: "hi" }) as never, {} as never, () => {});
    expect(res?.statusCode).toBe(502);
  });

  it("returns 200 with reply when OpenAI succeeds", async () => {
    mockSend
      .mockResolvedValueOnce({ Items: [] })
      .mockResolvedValueOnce({ Items: [] });
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: "Hello!" } }],
    });
    const res = await handler(event({ message: "hi" }) as never, {} as never, () => {});
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.reply).toBe("Hello!");
  });

  it("builds context with expenses and category/month totals", async () => {
    mockSend
      .mockResolvedValueOnce({
        Items: [
          {
            date: "2025-01-15",
            amount: 10,
            categoryId: "food",
            description: "lunch",
          },
        ],
      })
      .mockResolvedValueOnce({ Items: [{ categoryId: "custom-1", name: "My Custom" }] });
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: "You spent 10 on food." } }],
    });
    const res = await handler(event({ message: "What did I spend?" }) as never, {} as never, () => {});
    expect(res?.statusCode).toBe(200);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: "user",
            content: expect.stringContaining("2025-01-15"),
          }),
        ]),
      })
    );
  });

  it("returns serviceUnavailable when OpenAI returns empty reply", async () => {
    mockSend
      .mockResolvedValueOnce({ Items: [] })
      .mockResolvedValueOnce({ Items: [] });
    mockCreate.mockResolvedValue({ choices: [{ message: { content: "" } }] });
    const res = await handler(event({ message: "hi" }) as never, {} as never, () => {});
    expect(res?.statusCode).toBe(502);
  });

  it("returns serviceUnavailable when OpenAI throws", async () => {
    mockSend
      .mockResolvedValueOnce({ Items: [] })
      .mockResolvedValueOnce({ Items: [] });
    mockCreate.mockRejectedValue(new Error("API error"));
    const res = await handler(event({ message: "hi" }) as never, {} as never, () => {});
    expect(res?.statusCode).toBe(502);
  });
});
