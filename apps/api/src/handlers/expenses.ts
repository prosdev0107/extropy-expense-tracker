import type { APIGatewayProxyHandlerV2 } from "aws-lambda";
import {
  PutCommand,
  QueryCommand,
  DeleteCommand,
} from "@aws-sdk/lib-dynamodb";
import { docClient, getTableNames } from "../lib/dynamo";
import { getUserIdFromEvent, parseBody } from "../lib/auth";
import { validateExpenseCreateBody } from "../lib/expense-validation";
import { ok, created, badRequest, unauthorized, notFound, noContent } from "../lib/response";
import { v4 as uuidv4 } from "uuid";

const EXPENSES_TABLE = () => getTableNames().expenses;

const SK_PREFIX = "EXPENSE#";

function sk(date: string, id: string): string {
  return `${SK_PREFIX}${date}#${id}`;
}

function parseSk(sk: string): { date: string; id: string } | null {
  if (!sk.startsWith(SK_PREFIX)) return null;
  const rest = sk.slice(SK_PREFIX.length);
  const lastHash = rest.lastIndexOf("#");
  if (lastHash === -1) return null;
  return { date: rest.slice(0, lastHash), id: rest.slice(lastHash + 1) };
}

interface ExpenseBody {
  amount?: number;
  description?: string;
  categoryId?: string;
  date?: string;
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
  const isListOrCreate = path === "/expenses" || path === "/expenses/";
  const table = EXPENSES_TABLE();
  if (!table) return badRequest("Server misconfiguration");

  if (method === "GET" && isListOrCreate && !id) {
    const dateFrom = event.queryStringParameters?.dateFrom;
    const dateTo = event.queryStringParameters?.dateTo;
    const categoryId = event.queryStringParameters?.categoryId;

    let KeyConditionExpression = "userId = :userId";
    const ExpressionAttributeValues: Record<string, string> = { ":userId": userId };
    const ExpressionAttributeNames: Record<string, string> = { "#sk": "sk" };

    if (dateFrom && dateTo) {
      KeyConditionExpression += " AND #sk BETWEEN :skFrom AND :skTo";
      ExpressionAttributeValues[":skFrom"] = `${SK_PREFIX}${dateFrom}#`;
      ExpressionAttributeValues[":skTo"] = `${SK_PREFIX}${dateTo}#~`;
    } else {
      KeyConditionExpression += " AND begins_with(#sk, :skPrefix)";
      ExpressionAttributeValues[":skPrefix"] = SK_PREFIX;
    }

    const result = await docClient.send(
      new QueryCommand({
        TableName: table,
        KeyConditionExpression,
        ExpressionAttributeNames,
        ExpressionAttributeValues,
      })
    );

    let items = (result.Items ?? []).map(toResponse);
    if (categoryId) {
      items = items.filter((e) => e.categoryId === categoryId);
    }
    return ok({ items });
  }

  if (method === "POST" && isListOrCreate) {
    const body = parseBody<ExpenseBody>(event);
    const validated = validateExpenseCreateBody(body);
    if (!validated.valid) {
      return badRequest(validated.error);
    }
    const { data } = validated;
    const expenseId = uuidv4();
    const date = data.date;
    const skVal = sk(date, expenseId);
    const item = {
      userId,
      sk: skVal,
      expenseId,
      amount: data.amount,
      description: data.description ?? "",
      categoryId: data.categoryId,
      date,
      createdAt: new Date().toISOString(),
    };
    await docClient.send(
      new PutCommand({
        TableName: table,
        Item: item,
      })
    );
    return created(toResponse(item));
  }

  if (method === "GET" && id) {
    const gsiResult = await docClient.send(
      new QueryCommand({
        TableName: table,
        IndexName: "expenseIdIndex",
        KeyConditionExpression: "expenseId = :eid AND userId = :uid",
        ExpressionAttributeValues: { ":eid": id, ":uid": userId },
      })
    );
    const item = gsiResult.Items?.[0];
    if (!item) return notFound("Expense not found");
    return ok(toResponse(item));
  }

  if ((method === "PUT" || method === "DELETE") && id) {
    const gsiResult = await docClient.send(
      new QueryCommand({
        TableName: table,
        IndexName: "expenseIdIndex",
        KeyConditionExpression: "expenseId = :eid AND userId = :uid",
        ExpressionAttributeValues: { ":eid": id, ":uid": userId },
      })
    );
    const existing = gsiResult.Items?.[0] as
      | { userId: string; sk: string; amount: number; description?: string; categoryId: string }
      | undefined;
    if (!existing) return notFound("Expense not found");

    if (method === "DELETE") {
      await docClient.send(
        new DeleteCommand({
          TableName: table,
          Key: { userId: existing.userId, sk: existing.sk },
        })
      );
      return noContent();
    }

    const body = parseBody<ExpenseBody>(event);
    if (!body) return badRequest("Invalid body");
    const amount = body.amount != null ? Number(body.amount) : undefined;
    if (amount !== undefined && (isNaN(amount) || amount < 0)) {
      return badRequest("amount must be a non-negative number");
    }
    const date = body.date ? String(body.date).slice(0, 10) : parseSk(existing.sk)?.date;
    if (!date) return badRequest("date is required");
    const newSk = sk(date, id);
    const updated = {
      ...existing,
      sk: newSk,
      amount: amount ?? existing.amount,
      description: body.description !== undefined ? body.description : existing.description,
      categoryId: body.categoryId ?? existing.categoryId,
      date,
      updatedAt: new Date().toISOString(),
    };
    if (newSk !== existing.sk) {
      await docClient.send(
        new DeleteCommand({
          TableName: table,
          Key: { userId: existing.userId, sk: existing.sk },
        })
      );
    }
    await docClient.send(
      new PutCommand({
        TableName: table,
        Item: updated,
      })
    );
    return ok(toResponse(updated));
  }

  return badRequest("Unknown expenses route");
};
