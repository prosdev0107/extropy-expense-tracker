import type { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { PutCommand, QueryCommand, GetCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, getTableNames } from "../lib/dynamo";
import { getUserIdFromEvent, parseBody } from "../lib/auth";
import { ok, created, badRequest, unauthorized, notFound } from "../lib/response";
import { PREDEFINED_CATEGORIES } from "../lib/predefined-categories";
import { v4 as uuidv4 } from "uuid";

const CATEGORIES_TABLE = () => getTableNames().categories;
const SK_PREFIX = "CATEGORY#";
const BUDGET_PREFIX = "BUDGET#";

function parseCategoryId(skVal: string): string | null {
  if (!skVal.startsWith(SK_PREFIX)) return null;
  return skVal.slice(SK_PREFIX.length);
}

function isPredefinedCategoryId(id: string): boolean {
  return PREDEFINED_CATEGORIES.some((c) => c.id === id);
}

function parseBudget(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  const n = Number(value);
  if (Number.isNaN(n) || n < 0) return null;
  return n;
}

interface CategoryBody {
  name?: string;
  icon?: string;
  color?: string;
  budget?: number | null;
}

function toResponse(item: Record<string, unknown>) {
  const { userId: _u, sk: _s, ...rest } = item;
  return rest as Record<string, unknown>;
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const userId = getUserIdFromEvent(event);
  if (!userId) {
    return unauthorized("Missing or invalid token");
  }

  const method = event.requestContext?.http?.method;
  const path = event.requestContext?.http?.path ?? event.rawPath ?? "";
  const id = event.pathParameters?.id;
  const table = CATEGORIES_TABLE();
  if (!table) return badRequest("Server misconfiguration");

  if (method === "GET" && path === "/categories") {
    const [customResult, budgetResult] = await Promise.all([
      docClient.send(
        new QueryCommand({
          TableName: table,
          KeyConditionExpression: "userId = :uid AND begins_with(#sk, :prefix)",
          ExpressionAttributeNames: { "#sk": "sk" },
          ExpressionAttributeValues: { ":uid": userId, ":prefix": SK_PREFIX },
        })
      ),
      docClient.send(
        new QueryCommand({
          TableName: table,
          KeyConditionExpression: "userId = :uid AND begins_with(#sk, :prefix)",
          ExpressionAttributeNames: { "#sk": "sk" },
          ExpressionAttributeValues: { ":uid": userId, ":prefix": BUDGET_PREFIX },
        })
      ),
    ]);
    const budgetByPredefinedId: Record<string, number> = {};
    for (const row of (budgetResult.Items ?? []) as { sk: string; categoryId?: string; budget: number }[]) {
      const id = row.categoryId ?? (row.sk.startsWith(BUDGET_PREFIX) ? row.sk.slice(BUDGET_PREFIX.length) : "");
      if (id && typeof row.budget === "number" && row.budget >= 0) budgetByPredefinedId[id] = row.budget;
    }
    const custom = (customResult.Items ?? []).map((i) => {
      const row = i as { sk: string; categoryId?: string; name: string; icon?: string; color?: string; budget?: number };
      return {
        id: row.categoryId ?? parseCategoryId(row.sk) ?? "",
        name: row.name,
        icon: row.icon,
        color: row.color,
        budget: typeof row.budget === "number" && row.budget >= 0 ? row.budget : undefined,
        isCustom: true,
      };
    });
    const predefinedWithBudget = PREDEFINED_CATEGORIES.map((c) => ({
      ...c,
      budget: budgetByPredefinedId[c.id],
    }));
    const items = [...predefinedWithBudget, ...custom];
    return ok({ items });
  }

  if (method === "POST" && path === "/categories") {
    const body = parseBody<CategoryBody>(event);
    if (!body?.name || typeof body.name !== "string" || !body.name.trim()) {
      return badRequest("name is required");
    }
    const budget = parseBudget(body.budget);
    const categoryId = uuidv4();
    const skVal = `${SK_PREFIX}${categoryId}`;
    const item: Record<string, unknown> = {
      userId,
      sk: skVal,
      categoryId,
      name: body.name.trim(),
      icon: body.icon?.trim(),
      color: body.color?.trim(),
      isCustom: true,
      createdAt: new Date().toISOString(),
    };
    if (budget !== null) item.budget = budget;
    await docClient.send(
      new PutCommand({
        TableName: table,
        Item: item,
      })
    );
    return created(toResponse(item));
  }

  if (method === "PUT" && id) {
    const body = parseBody<CategoryBody>(event);
    if (!body) return badRequest("Invalid body");

    if (isPredefinedCategoryId(id)) {
      if (body.budget === undefined && body.name === undefined && body.icon === undefined && body.color === undefined) {
        return badRequest("budget is required when updating a predefined category (send { budget: number })");
      }
      const budget = parseBudget(body.budget);
      const value = budget !== null ? budget : 0;
      const skVal = `${BUDGET_PREFIX}${id}`;
      const item = {
        userId,
        sk: skVal,
        categoryId: id,
        budget: value,
        updatedAt: new Date().toISOString(),
      };
      await docClient.send(
        new PutCommand({
          TableName: table,
          Item: item,
        })
      );
      const predefined = PREDEFINED_CATEGORIES.find((c) => c.id === id);
      return ok({
        id: predefined?.id ?? id,
        name: predefined?.name ?? id,
        isCustom: false,
        budget: item.budget,
      });
    }

    const skVal = `${SK_PREFIX}${id}`;
    const { Item: existing } = await docClient.send(
      new GetCommand({
        TableName: table,
        Key: { userId, sk: skVal },
      })
    );
    if (!existing) return notFound("Category not found");
    const name = body.name !== undefined ? String(body.name).trim() : (existing as { name: string }).name;
    if (!name) return badRequest("name is required");
    const updated = {
      ...existing,
      name,
      icon: body.icon !== undefined ? body.icon?.trim() : (existing as { icon?: string }).icon,
      color: body.color !== undefined ? body.color?.trim() : (existing as { color?: string }).color,
      updatedAt: new Date().toISOString(),
    } as Record<string, unknown>;
    if ("budget" in body) {
      const b = parseBudget(body.budget);
      if (b !== null) updated.budget = b;
      else delete updated.budget;
    }
    await docClient.send(
      new PutCommand({
        TableName: table,
        Item: updated,
      })
    );
    return ok(toResponse(updated));
  }

  return badRequest("Unknown categories route");
};
