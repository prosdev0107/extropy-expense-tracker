import { describe, it, expect, beforeEach } from "vitest";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { signToken, verifyToken, parseBody, getUserIdFromEvent } from "./auth";

const TEST_SECRET = "test-secret";

describe("auth", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = TEST_SECRET;
  });

  describe("signToken / verifyToken", () => {
    it("signs and verifies a token round-trip", () => {
      const payload = { userId: "u1", email: "a@b.com" };
      const token = signToken(payload);
      expect(typeof token).toBe("string");
      expect(token.length).toBeGreaterThan(10);
      const decoded = verifyToken(token);
      expect(decoded).not.toBeNull();
      expect(decoded?.userId).toBe("u1");
      expect(decoded?.email).toBe("a@b.com");
    });

    it("returns null for invalid token", () => {
      expect(verifyToken("invalid")).toBeNull();
      expect(verifyToken("")).toBeNull();
      expect(verifyToken("Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.xxx")).toBeNull();
    });

    it("returns null when token signed with different secret", () => {
      const token = signToken({ userId: "u1", email: "a@b.com" });
      const prev = process.env.JWT_SECRET;
      process.env.JWT_SECRET = "other-secret";
      expect(verifyToken(token)).toBeNull();
      process.env.JWT_SECRET = prev;
    });

    it("returns null for malformed JWT (wrong segment count)", () => {
      expect(verifyToken("a")).toBeNull();
      expect(verifyToken("a.b")).toBeNull();
    });
  });

  describe("parseBody", () => {
    it("parses JSON string body", () => {
      const event = { body: '{"foo":1}' } as APIGatewayProxyEventV2;
      expect(parseBody<{ foo: number }>(event)).toEqual({ foo: 1 });
    });

    it("returns body as-is when already object", () => {
      const event = { body: { foo: 2 } } as unknown as APIGatewayProxyEventV2;
      expect(parseBody<{ foo: number }>(event)).toEqual({ foo: 2 });
    });

    it("returns null for empty or missing body", () => {
      expect(parseBody({ body: undefined } as APIGatewayProxyEventV2)).toBeNull();
      expect(parseBody({ body: "" } as APIGatewayProxyEventV2)).toBeNull();
    });

    it("returns null for invalid JSON", () => {
      const event = { body: "not json" } as APIGatewayProxyEventV2;
      expect(parseBody(event)).toBeNull();
    });

    it("returns null for invalid JSON (trailing comma)", () => {
      const event = { body: '{"a":1,}' } as APIGatewayProxyEventV2;
      expect(parseBody(event)).toBeNull();
    });

    it("parses body with nested objects", () => {
      const event = { body: '{"user":{"name":"x"},"id":1}' } as APIGatewayProxyEventV2;
      expect(parseBody<{ user: { name: string }; id: number }>(event)).toEqual({ user: { name: "x" }, id: 1 });
    });
  });

  describe("getUserIdFromEvent", () => {
    it("returns userId when valid Bearer token", () => {
      const token = signToken({ userId: "u2", email: "c@d.com" });
      const event = {
        headers: { authorization: `Bearer ${token}` },
      } as APIGatewayProxyEventV2;
      expect(getUserIdFromEvent(event)).toBe("u2");
    });

    it("returns null when no Authorization header", () => {
      const event = { headers: {} } as APIGatewayProxyEventV2;
      expect(getUserIdFromEvent(event)).toBeNull();
    });

    it("returns null when token is invalid", () => {
      const event = {
        headers: { authorization: "Bearer invalid-token" },
      } as APIGatewayProxyEventV2;
      expect(getUserIdFromEvent(event)).toBeNull();
    });

    it("returns null when not Bearer scheme", () => {
      const event = {
        headers: { authorization: "Basic xyz" },
      } as APIGatewayProxyEventV2;
      expect(getUserIdFromEvent(event)).toBeNull();
    });

    it("returns null when Bearer has no token (only spaces)", () => {
      const event = {
        headers: { authorization: "Bearer   " },
      } as APIGatewayProxyEventV2;
      expect(getUserIdFromEvent(event)).toBeNull();
    });

    it("accepts Authorization with lowercase key", () => {
      const token = signToken({ userId: "u3", email: "e@f.com" });
      const event = {
        headers: { authorization: `Bearer ${token}` },
      } as APIGatewayProxyEventV2;
      expect(getUserIdFromEvent(event)).toBe("u3");
    });
  });
});
