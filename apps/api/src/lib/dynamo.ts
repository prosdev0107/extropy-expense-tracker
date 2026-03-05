import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({});
export const docClient = DynamoDBDocumentClient.from(client);

/**
 * Table names are read from process.env because on AWS Lambda they are set by
 * Serverless at deploy time (serverless.yml provider.environment). The same
 * code then works for any stage (e.g. dev, prod) which get different table
 * names like extropy-expense-api-dev-expenses. When running locally (e.g.
 * serverless offline), ensure these env vars are set (e.g. via .env).
 */
export function getTableNames() {
  return {
    users: process.env.USERS_TABLE ?? "",
    expenses: process.env.EXPENSES_TABLE ?? "",
    categories: process.env.CATEGORIES_TABLE ?? "",
  };
}
