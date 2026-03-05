import type { APIGatewayProxyHandlerV2 } from "aws-lambda";
import { PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, getTableNames } from "../lib/dynamo";
import { signToken, parseBody } from "../lib/auth";
import { validateRegisterInput, validateLoginInput } from "../lib/auth-validation";
import { ok, created, badRequest, unauthorized } from "../lib/response";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";

const USERS_TABLE = () => getTableNames().users;

interface RegisterBody {
  email?: string;
  password?: string;
  confirmPassword?: string;
}

interface LoginBody {
  email?: string;
  password?: string;
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const method = event.requestContext?.http?.method;
  const path = event.requestContext?.http?.path ?? event.rawPath ?? "";

  if (method === "POST" && path.endsWith("/register")) {
    const body = parseBody<RegisterBody>(event);
    const validated = validateRegisterInput(body);
    if (!validated.valid) {
      return badRequest(validated.error);
    }
    const { email } = validated;
    const passwordHash = await bcrypt.hash((body as RegisterBody).password!, 10);
    const userId = uuidv4();

    const table = USERS_TABLE();
    if (!table) return badRequest("Server misconfiguration");

    const { Items: existing } = await docClient.send(
      new QueryCommand({
        TableName: table,
        IndexName: "emailIndex",
        KeyConditionExpression: "email = :email",
        ExpressionAttributeValues: { ":email": email },
        ProjectionExpression: "userId",
      })
    );
    if (existing && existing.length > 0) {
      return badRequest("Email already registered");
    }

    await docClient.send(
      new PutCommand({
        TableName: table,
        Item: {
          userId,
          email,
          passwordHash,
          createdAt: new Date().toISOString(),
        },
      })
    );

    const token = signToken({ userId, email });
    return created({
      token,
      user: { id: userId, email },
    });
  }

  if (method === "POST" && path.endsWith("/login")) {
    const body = parseBody<LoginBody>(event);
    const validated = validateLoginInput(body);
    if (!validated.valid) {
      return badRequest(validated.error);
    }
    const { email, password } = validated;
    const table = USERS_TABLE();
    if (!table) return badRequest("Server misconfiguration");

    const { Items } = await docClient.send(
      new QueryCommand({
        TableName: table,
        IndexName: "emailIndex",
        KeyConditionExpression: "email = :email",
        ExpressionAttributeValues: { ":email": email },
        ProjectionExpression: "userId, email, passwordHash",
      })
    );
    const Item = Items?.[0];

    if (!Item || Item.userId === undefined) {
      return unauthorized("Invalid email or password");
    }

    const user = Item as { userId: string; email: string; passwordHash: string };
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return unauthorized("Invalid email or password");
    }

    const token = signToken({ userId: user.userId, email: user.email });
    return ok({
      token,
      user: { id: user.userId, email: user.email },
    });
  }

  return badRequest("Unknown auth route");
};
