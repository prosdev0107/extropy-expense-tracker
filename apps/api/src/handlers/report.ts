import type { APIGatewayProxyEventV2, APIGatewayProxyHandlerV2 } from "aws-lambda";
import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, getTableNames } from "../lib/dynamo";
import { getUserIdFromEvent } from "../lib/auth";
import { ok, badRequest, unauthorized, csvAttachment } from "../lib/response";
import { PREDEFINED_CATEGORIES } from "../lib/predefined-categories";

const EXPENSES_TABLE = () => getTableNames().expenses;
const CATEGORIES_TABLE = () => getTableNames().categories;
const SK_PREFIX = "EXPENSE#";

function escapeCsvValue(value: string): string {
  if (!/[\n",]/.test(value)) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

function buildCsv(
  rows: { date: string; amount: number; categoryName: string; description: string }[]
): string {
  const header = "Date,Amount,Category,Description";
  const body = rows
    .map(
      (r) =>
        `${escapeCsvValue(r.date)},${Number(r.amount)},${escapeCsvValue(r.categoryName)},${escapeCsvValue(r.description ?? "")}`
    )
    .join("\n");
  return `${header}\n${body}`;
}

async function handleTrends(event: APIGatewayProxyEventV2, userId: string) {
  const table = EXPENSES_TABLE();
  if (!table) return badRequest("Server misconfiguration");

  const monthsParam = event.queryStringParameters?.months;
  const months = Math.min(24, Math.max(1, parseInt(monthsParam ?? "6", 10) || 6));

  const now = new Date();
  const endYear = now.getFullYear();
  const endMonth = now.getMonth();
  const startDate = new Date(endYear, endMonth - months + 1, 1);
  const startYear = startDate.getFullYear();
  const startMonth = startDate.getMonth();
  const dateFrom = `${startYear}-${String(startMonth + 1).padStart(2, "0")}-01`;
  const lastDay = new Date(endYear, endMonth + 1, 0).getDate();
  const dateTo = `${endYear}-${String(endMonth + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  const skFrom = `${SK_PREFIX}${dateFrom}#`;
  const skTo = `${SK_PREFIX}${dateTo}#~`;

  const result = await docClient.send(
    new QueryCommand({
      TableName: table,
      KeyConditionExpression: "userId = :uid AND #sk BETWEEN :skFrom AND :skTo",
      ExpressionAttributeNames: { "#sk": "sk" },
      ExpressionAttributeValues: {
        ":uid": userId,
        ":skFrom": skFrom,
        ":skTo": skTo,
      },
    })
  );

  const items = (result.Items ?? []) as { amount?: number; sk?: string; date?: string }[];
  const byMonth: Record<string, number> = {};
  for (let i = 0; i < months; i++) {
    const d = new Date(startYear, startMonth + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    byMonth[key] = 0;
  }
  for (const e of items) {
    const dateStr = e.date ?? e.sk?.slice(SK_PREFIX.length).split("#")[0] ?? "";
    const monthKey = dateStr.slice(0, 7);
    if (monthKey.length === 7 && Object.prototype.hasOwnProperty.call(byMonth, monthKey)) {
      byMonth[monthKey] += e.amount ?? 0;
    }
  }

  const points = Object.entries(byMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, total]) => ({ month, total }));

  return ok({ points });
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const userId = getUserIdFromEvent(event);
  if (!userId) {
    return unauthorized("Missing or invalid token");
  }

  const path = event.rawPath ?? event.requestContext?.http?.path ?? "";
  const isExport = path === "/report/export" || path.endsWith("/report/export");
  const isTrends = path === "/report/trends" || path.endsWith("/report/trends");

  if (isTrends) {
    return handleTrends(event, userId);
  }

  const month = event.queryStringParameters?.month;
  const dateFrom = event.queryStringParameters?.dateFrom;
  const dateTo = event.queryStringParameters?.dateTo;

  let skFrom: string;
  let skTo: string;

  if (month) {
    const [y, m] = month.split("-");
    if (!y || !m || m.length !== 2) {
      return badRequest("month must be YYYY-MM");
    }
    const start = `${y}-${m}-01`;
    const lastDay = new Date(parseInt(y, 10), parseInt(m, 10), 0).getDate();
    const end = `${y}-${m}-${String(lastDay).padStart(2, "0")}`;
    skFrom = `${SK_PREFIX}${start}#`;
    skTo = `${SK_PREFIX}${end}#~`;
  } else if (dateFrom && dateTo) {
    skFrom = `${SK_PREFIX}${dateFrom.slice(0, 10)}#`;
    skTo = `${SK_PREFIX}${dateTo.slice(0, 10)}#~`;
  } else {
    return badRequest("Provide month (YYYY-MM) or dateFrom and dateTo");
  }

  const table = EXPENSES_TABLE();
  if (!table) return badRequest("Server misconfiguration");

  const result = await docClient.send(
    new QueryCommand({
      TableName: table,
      KeyConditionExpression: "userId = :uid AND #sk BETWEEN :skFrom AND :skTo",
      ExpressionAttributeNames: { "#sk": "sk" },
      ExpressionAttributeValues: {
        ":uid": userId,
        ":skFrom": skFrom,
        ":skTo": skTo,
      },
    })
  );

  const items = (result.Items ?? []) as {
    amount?: number;
    categoryId?: string;
    date?: string;
    description?: string;
    sk?: string;
  }[];

  const categoryNameById: Record<string, string> = {};
  const budgetByCategoryId: Record<string, number> = {};
  for (const c of PREDEFINED_CATEGORIES) {
    categoryNameById[c.id] = c.name;
  }
  const categoriesTable = CATEGORIES_TABLE();
  if (categoriesTable) {
    const catResult = await docClient.send(
      new QueryCommand({
        TableName: categoriesTable,
        KeyConditionExpression: "userId = :uid AND begins_with(#sk, :prefix)",
        ExpressionAttributeNames: { "#sk": "sk" },
        ExpressionAttributeValues: { ":uid": userId, ":prefix": "CATEGORY#" },
      })
    );
    for (const c of (catResult.Items ?? []) as { categoryId?: string; name: string; budget?: number }[]) {
      if (c.categoryId) {
        categoryNameById[c.categoryId] = c.name;
        if (typeof c.budget === "number" && c.budget >= 0) budgetByCategoryId[c.categoryId] = c.budget;
      }
    }
  }

  if (isExport) {
    const rows = items.map((e) => {
      const date = e.date ?? e.sk?.slice(SK_PREFIX.length).split("#")[0] ?? "";
      return {
        date,
        amount: e.amount ?? 0,
        categoryName: categoryNameById[e.categoryId ?? ""] ?? e.categoryId ?? "Other",
        description: e.description ?? "",
      };
    });
    const csv = buildCsv(rows);
    return csvAttachment(csv);
  }

  const total = items.reduce((sum, e) => sum + (e.amount ?? 0), 0);
  const byCategoryId: Record<string, number> = {};
  for (const e of items) {
    const cid = e.categoryId ?? "other";
    byCategoryId[cid] = (byCategoryId[cid] ?? 0) + (e.amount ?? 0);
  }

  if (categoriesTable) {
    const budgetResult = await docClient.send(
      new QueryCommand({
        TableName: categoriesTable,
        KeyConditionExpression: "userId = :uid AND begins_with(#sk, :prefix)",
        ExpressionAttributeNames: { "#sk": "sk" },
        ExpressionAttributeValues: { ":uid": userId, ":prefix": "BUDGET#" },
      })
    );
    for (const row of (budgetResult.Items ?? []) as { sk: string; categoryId?: string; budget: number }[]) {
      const id = row.categoryId ?? (row.sk.startsWith("BUDGET#") ? row.sk.slice(7) : "");
      if (id && typeof row.budget === "number" && row.budget >= 0) budgetByCategoryId[id] = row.budget;
    }
  }

  const byCategory = Object.entries(byCategoryId).map(([categoryId, totalAmount]) => ({
    categoryId,
    categoryName: categoryNameById[categoryId] ?? categoryId,
    total: totalAmount,
    budget: budgetByCategoryId[categoryId],
  }));

  return ok({
    total,
    byCategory,
  });
};
