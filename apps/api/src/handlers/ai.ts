import type { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import OpenAI from "openai";
import { docClient, getTableNames } from "../lib/dynamo";
import { getUserIdFromEvent, parseBody } from "../lib/auth";
import { ok, badRequest, unauthorized, serviceUnavailable } from "../lib/response";
import { PREDEFINED_CATEGORIES } from "../lib/predefined-categories";

const EXPENSES_TABLE = () => getTableNames().expenses;
const CATEGORIES_TABLE = () => getTableNames().categories;
const SK_PREFIX = "EXPENSE#";

const SYSTEM_PROMPT = `You are a helpful assistant that answers questions about the user's personal expenses. You will be given structured data about their expenses (list, totals by category, by month). Answer only based on this data. Be concise and friendly. If the question cannot be answered from the data, say so. Do not make up numbers or categories. Use the category names and amounts provided.`;

function buildContext(
  expenses: { date: string; amount: number; description?: string; categoryName: string }[],
  byCategory: { categoryName: string; total: number }[],
  byMonth: { month: string; total: number }[]
): string {
  const lines: string[] = ["--- Expense data (use only this to answer) ---"];
  if (expenses.length > 0) {
    lines.push("Recent expenses (date, amount, category, description):");
    const recent = expenses.slice(0, 100).map(
      (e) => `  ${e.date} | ${e.amount} | ${e.categoryName} | ${e.description ?? ""}`
    );
    lines.push(recent.join("\n"));
  }
  if (byCategory.length > 0) {
    lines.push("Totals by category:");
    byCategory.forEach((c) => lines.push(`  ${c.categoryName}: ${c.total}`));
  }
  if (byMonth.length > 0) {
    lines.push("Totals by month:");
    byMonth.forEach((m) => lines.push(`  ${m.month}: ${m.total}`));
  }
  if (lines.length === 1) {
    lines.push("No expenses recorded yet.");
  }
  return lines.join("\n");
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const method = event.requestContext?.http?.method;
  if (method !== "POST") {
    return badRequest("Method not allowed");
  }

  const userId = getUserIdFromEvent(event);
  if (!userId) {
    return unauthorized("Missing or invalid token");
  }

  const body = parseBody<{ message?: string }>(event);
  const message = body?.message?.trim();
  if (!message) {
    return badRequest("message is required");
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return serviceUnavailable("Assistant is not configured. Please try again later.");
  }

  const expensesTable = EXPENSES_TABLE();
  const categoriesTable = CATEGORIES_TABLE();
  if (!expensesTable) {
    console.error("AI handler: EXPENSES_TABLE env is not set");
    return serviceUnavailable(
      "Assistant is not configured (missing table config). Please try again later."
    );
  }

  const now = new Date();
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 6, 1);
  const skFrom = `${SK_PREFIX}${sixMonthsAgo.toISOString().slice(0, 10)}#`;
  const skTo = `${SK_PREFIX}${now.toISOString().slice(0, 10)}#~`;

  const expenseResult = await docClient.send(
    new QueryCommand({
      TableName: expensesTable,
      KeyConditionExpression: "userId = :uid AND #sk BETWEEN :skFrom AND :skTo",
      ExpressionAttributeNames: { "#sk": "sk" },
      ExpressionAttributeValues: { ":uid": userId, ":skFrom": skFrom, ":skTo": skTo },
    })
  );

  const items = (expenseResult.Items ?? []) as {
    date?: string;
    amount?: number;
    description?: string;
    categoryId?: string;
  }[];

  const categoryNameById: Record<string, string> = {};
  for (const c of PREDEFINED_CATEGORIES) {
    categoryNameById[c.id] = c.name;
  }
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

  const byCategoryId: Record<string, number> = {};
  const byMonthId: Record<string, number> = {};
  for (const e of items) {
    const amount = e.amount ?? 0;
    const cid = e.categoryId ?? "other";
    byCategoryId[cid] = (byCategoryId[cid] ?? 0) + amount;
    const month = e.date?.slice(0, 7) ?? "";
    if (month) byMonthId[month] = (byMonthId[month] ?? 0) + amount;
  }

  const byCategory = Object.entries(byCategoryId).map(([id, total]) => ({
    categoryName: categoryNameById[id] ?? id,
    total,
  }));
  const byMonth = Object.entries(byMonthId)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, total]) => ({ month, total }));

  const context = buildContext(
    items.map((e) => ({
      date: e.date ?? "",
      amount: e.amount ?? 0,
      description: e.description,
      categoryName: categoryNameById[e.categoryId ?? ""] ?? e.categoryId ?? "other",
    })),
    byCategory,
    byMonth
  );

  const userContent = `${context}\n\n--- User question ---\n${message}`;

  try {
    const openai = new OpenAI({ apiKey });
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
      max_tokens: 500,
    });

    const reply = completion.choices[0]?.message?.content?.trim();
    if (!reply) {
      return serviceUnavailable("Assistant could not generate a reply. Please try again.");
    }
    return ok({ reply });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("OpenAI error:", message, err);
    return serviceUnavailable(
      "Assistant is temporarily unavailable. Please try again later."
    );
  }
};
