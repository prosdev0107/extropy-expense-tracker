import type { APIGatewayProxyResultV2 } from "aws-lambda";

const CORS_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export function json(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  };
}

export function ok<T>(body: T): APIGatewayProxyResultV2 {
  return json(200, body);
}

export function created<T>(body: T): APIGatewayProxyResultV2 {
  return json(201, body);
}

export function badRequest(message: string): APIGatewayProxyResultV2 {
  return json(400, { error: message });
}

export function unauthorized(message: string): APIGatewayProxyResultV2 {
  return json(401, { error: message });
}

export function notFound(message: string): APIGatewayProxyResultV2 {
  return json(404, { error: message });
}

export function noContent(): APIGatewayProxyResultV2 {
  return { statusCode: 204, headers: CORS_HEADERS, body: "" };
}

export function serverError(message: string): APIGatewayProxyResultV2 {
  return json(500, { error: message });
}

export function serviceUnavailable(message: string): APIGatewayProxyResultV2 {
  return json(502, { error: message });
}

/** Returns 200 with CSV body and attachment disposition. */
export function csvAttachment(csvBody: string, filename = "expenses.csv"): APIGatewayProxyResultV2 {
  return {
    statusCode: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
    body: csvBody,
  };
}
