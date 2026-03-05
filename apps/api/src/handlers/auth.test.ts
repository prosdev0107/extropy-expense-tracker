import { describe, it, expect, vi, beforeEach } from "vitest";
import * as dynamo from "../lib/dynamo";
import { handler } from "./auth";

const mockSend = vi.fn();
vi.mock("../lib/dynamo", () => ({
  getTableNames: vi.fn(() => ({ users: "users-table", expenses: "", categories: "" })),
  docClient: { send: (...args: unknown[]) => mockSend(...args) },
}));

vi.mock("../lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/auth")>();
  return {
    ...actual,
    signToken: vi.fn(() => "mock-jwt"),
    parseBody: vi.fn((event: { body?: string }) =>
      event.body ? JSON.parse(event.body) : null
    ),
  };
});

vi.mock("bcryptjs", () => ({
  default: {
    hash: vi.fn(() => Promise.resolve("hashed")),
    compare: vi.fn(() => Promise.resolve(true)),
  },
}));

vi.mock("uuid", () => ({ v4: () => "uuid-1" }));

function event(method: string, path: string, body?: object) {
  return {
    requestContext: { http: { method, path } },
    body: body ? JSON.stringify(body) : undefined,
  };
}

describe("auth handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns badRequest for unknown route", async () => {
    mockSend.mockResolvedValue({ Items: [] });
    const res = await handler(
      event("POST", "/auth/other") as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
    expect(JSON.parse((res as { body: string }).body).error).toContain("Unknown");
  });

  it("register: returns badRequest when validation fails", async () => {
    const res = await handler(
      event("POST", "/auth/register", { email: "a@b.com" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });

  it("register: returns 201 when email is new", async () => {
    mockSend
      .mockResolvedValueOnce({ Items: [] })
      .mockResolvedValueOnce(undefined);
    const res = await handler(
      event("POST", "/auth/register", {
        email: "new@test.com",
        password: "password123",
        confirmPassword: "password123",
      }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(201);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.token).toBe("mock-jwt");
    expect(body.user.email).toBe("new@test.com");
  });

  it("register: returns badRequest when email already registered", async () => {
    mockSend.mockResolvedValue({ Items: [{ userId: "u1" }] });
    const res = await handler(
      event("POST", "/auth/register", {
        email: "existing@test.com",
        password: "password123",
        confirmPassword: "password123",
      }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
    expect(JSON.parse((res as { body: string }).body).error).toContain("already registered");
  });

  it("login: returns 200 with token when credentials valid", async () => {
    mockSend.mockResolvedValue({
      Items: [
        {
          userId: "u1",
          email: "u@b.com",
          passwordHash: "hashed",
        },
      ],
    });
    const res = await handler(
      event("POST", "/auth/login", { email: "u@b.com", password: "pass" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(200);
    const body = JSON.parse((res as { body: string }).body);
    expect(body.token).toBe("mock-jwt");
  });

  it("login: returns 401 when user not found", async () => {
    mockSend.mockResolvedValue({ Items: [] });
    const res = await handler(
      event("POST", "/auth/login", { email: "none@b.com", password: "pass" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(401);
  });

  it("login: returns badRequest when validation fails", async () => {
    const res = await handler(
      event("POST", "/auth/login", { email: "a@b.com" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
  });

  it("login: returns 401 when Item has no userId", async () => {
    mockSend.mockResolvedValue({
      Items: [{ email: "u@b.com", passwordHash: "hash" }],
    });
    const res = await handler(
      event("POST", "/auth/login", { email: "u@b.com", password: "pass" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(401);
  });

  it("login: returns 401 when password invalid", async () => {
    const bcrypt = await import("bcryptjs");
    vi.mocked(bcrypt.default.compare).mockResolvedValueOnce(false as never);
    mockSend.mockResolvedValue({
      Items: [{ userId: "u1", email: "u@b.com", passwordHash: "hash" }],
    });
    const res = await handler(
      event("POST", "/auth/login", { email: "u@b.com", password: "wrong" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(401);
  });

  it("returns badRequest when users table name is missing", async () => {
    vi.mocked(dynamo.getTableNames).mockReturnValueOnce({
      users: "",
      expenses: "",
      categories: "",
    });
    const res = await handler(
      event("POST", "/auth/login", { email: "u@b.com", password: "pass" }) as never,
      {} as never,
      () => {}
    );
    expect(res?.statusCode).toBe(400);
    expect(JSON.parse((res as { body: string }).body).error).toContain("misconfiguration");
  });
});
