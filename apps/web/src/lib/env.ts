/**
 * API base URL for backend. Set in .env.development (dev) or .env.production (build).
 * No trailing slash. Defaults to http://localhost:3000 (serverless-offline httpPort = routes).
 */
export function getApiUrl(env: { VITE_API_URL?: string } = import.meta.env): string {
  const url = env.VITE_API_URL;
  if (url && typeof url === "string") {
    return url.replace(/\/$/, "");
  }
  return "http://localhost:3000";
}
