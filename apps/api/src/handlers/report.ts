import type { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, getTableNames } from "../lib/dynamo";
import { getUserIdFromEvent } from "../lib/auth";
import { ok, badRequest, unauthorized } from "../lib/response";
import { PREDEFINED_CATEGORIES } from "../lib/predefined-categories";

const EXPENSES_TABLE = () => getTableNames().expenses;
const CATEGORIES_TABLE = () => getTableNames().categories;
const SK_PREFIX = "EXPENSE#";

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const userId = getUserIdFromEvent(event);
  if (!userId) {
    return unauthorized("Missing or invalid token");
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

  const items = (result.Items ?? []) as { amount: number; categoryId: string }[];
  const total = items.reduce((sum, e) => sum + (e.amount ?? 0), 0);
  const byCategoryId: Record<string, number> = {};
  for (const e of items) {
    const cid = e.categoryId ?? "other";
    byCategoryId[cid] = (byCategoryId[cid] ?? 0) + (e.amount ?? 0);
  }

  const categoryNameById: Record<string, string> = {};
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
    for (const c of (catResult.Items ?? []) as { categoryId?: string; name: string }[]) {
      if (c.categoryId) categoryNameById[c.categoryId] = c.name;
    }
  }

  const byCategory = Object.entries(byCategoryId).map(([categoryId, totalAmount]) => ({
    categoryId,
    categoryName: categoryNameById[categoryId] ?? categoryId,
    total: totalAmount,
  }));

  return ok({
    total,
    byCategory,
  });
};
