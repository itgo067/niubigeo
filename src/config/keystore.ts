import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ALLOWED_KEYS = new Set([
  "OPENROUTER_API_KEY",
  "OPENROUTER_KEY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "GEMINI_API_KEY",
  "PERPLEXITY_API_KEY",
  "DEEPSEEK_API_KEY",
  "OPENAI_COMPATIBLE_API_KEY",
  "OPENAI_COMPATIBLE_BASE_URL",
]);

function keysFilePath(): string {
  return process.env.KEYS_FILE || join(process.env.RUNS_DIR || "runs", "provider-keys.json");
}

function readStoredKeys(): Record<string, string> {
  const path = keysFilePath();
  if (!existsSync(path)) return {};
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
    const result: Record<string, string> = {};
    for (const key of ALLOWED_KEYS) {
      const value = parsed[key];
      if (typeof value === "string" && value.trim()) result[key] = value.trim();
    }
    return result;
  } catch {
    return {};
  }
}

export function storedKeyValue(key: string): string | undefined {
  if (!ALLOWED_KEYS.has(key)) return undefined;
  return readStoredKeys()[key];
}

export function saveStoredKeys(updates: Record<string, string>): void {
  for (const key of Object.keys(updates)) {
    if (!ALLOWED_KEYS.has(key)) {
      throw new Error(`Unsupported key "${key}". Allowed keys: ${[...ALLOWED_KEYS].join(", ")}`);
    }
  }
  const current = readStoredKeys();
  for (const [key, value] of Object.entries(updates)) {
    const trimmed = value.trim();
    if (trimmed) current[key] = trimmed;
    else delete current[key];
  }
  const path = keysFilePath();
  mkdirSync(dirname(path), { recursive: true });
  const tempPath = `${path}.tmp-${process.pid}`;
  writeFileSync(tempPath, JSON.stringify(current, null, 2) + "\n", { mode: 0o600 });
  renameSync(tempPath, path);
}
