import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const envPath = resolve(root, ".env.production");

// Load .env.production (simple key=value, no quotes)
let DEPLOY_BUCKET = process.env.DEPLOY_BUCKET;
if (!DEPLOY_BUCKET) {
  try {
    const env = readFileSync(envPath, "utf8");
    for (const line of env.split("\n")) {
      const m = line.match(/^\s*DEPLOY_BUCKET\s*=\s*(.+?)\s*$/);
      if (m) {
        DEPLOY_BUCKET = m[1].replace(/^["']|["']$/g, "").trim();
        break;
      }
    }
  } catch (_) {}
}

if (!DEPLOY_BUCKET) {
  console.error(
    "Missing DEPLOY_BUCKET. Set it in apps/web/.env.production or in the environment."
  );
  process.exit(1);
}

console.log("Building...");
execSync("pnpm run build", { cwd: root, stdio: "inherit" });

console.log("Syncing to s3://" + DEPLOY_BUCKET + "...");
execSync(`aws s3 sync dist s3://${DEPLOY_BUCKET} --delete`, {
  cwd: root,
  stdio: "inherit",
});

console.log("Done.");
