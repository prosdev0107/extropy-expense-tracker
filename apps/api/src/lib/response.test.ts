import { describe, it, expect } from "vitest";
import {
  ok,
  created,
  badRequest,
  unauthorized,
  notFound,
  noContent,
  serverError,
  serviceUnavailable,
  csvAttachment,
} from "./response";

const CORS = "Access-Control-Allow-Origin";

describe("response helpers", () => {
  it("ok returns 200 with JSON body and CORS", () => {
    const res = ok({ foo: "bar" });
    expect(res.statusCode).toBe(200);
    expect(res.headers?.[CORS]).toBe("*");
    expect(res.headers?.["Content-Type"]).toBe("application/json");
    expect(JSON.parse(res.body as string)).toEqual({ foo: "bar" });
  });

  it("created returns 201 with body and CORS", () => {
    const res = created({ id: "1" });
    expect(res.statusCode).toBe(201);
    expect(res.headers?.[CORS]).toBe("*");
    expect(JSON.parse(res.body as string)).toEqual({ id: "1" });
  });

  it("badRequest returns 400 with error message", () => {
    const res = badRequest("Invalid input");
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body as string)).toEqual({ error: "Invalid input" });
  });

  it("unauthorized returns 401 with error message", () => {
    const res = unauthorized("Missing token");
    expect(res.statusCode).toBe(401);
    expect(JSON.parse(res.body as string)).toEqual({ error: "Missing token" });
  });

  it("notFound returns 404 with error message", () => {
    const res = notFound("Resource not found");
    expect(res.statusCode).toBe(404);
    expect(JSON.parse(res.body as string)).toEqual({ error: "Resource not found" });
  });

  it("noContent returns 204 with empty body", () => {
    const res = noContent();
    expect(res.statusCode).toBe(204);
    expect(res.body).toBe("");
    expect(res.headers?.[CORS]).toBe("*");
  });

  it("serviceUnavailable returns 502 with error message", () => {
    const res = serviceUnavailable("Try again later");
    expect(res.statusCode).toBe(502);
    expect(JSON.parse(res.body as string)).toEqual({ error: "Try again later" });
  });

  it("serverError returns 500 with error message", () => {
    const res = serverError("Internal error");
    expect(res.statusCode).toBe(500);
    expect(JSON.parse(res.body as string)).toEqual({ error: "Internal error" });
  });

  it("ok with empty object", () => {
    const res = ok({});
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body as string)).toEqual({});
  });

  it("badRequest with empty string message", () => {
    const res = badRequest("");
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body as string)).toEqual({ error: "" });
  });

  it("csvAttachment returns 200 with CSV Content-Type and attachment disposition", () => {
    const res = csvAttachment("Date,Amount\n2025-01-01,10", "expenses.csv");
    expect(res.statusCode).toBe(200);
    expect(res.headers?.["Content-Type"]).toContain("text/csv");
    expect(res.headers?.["Content-Disposition"]).toContain("attachment");
    expect(res.headers?.["Content-Disposition"]).toContain("expenses.csv");
    expect(res.body).toBe("Date,Amount\n2025-01-01,10");
  });
});
