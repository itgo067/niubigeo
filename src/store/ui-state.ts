import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { runsDir } from "../config/env.js";

const FORM_KEYS = new Set([
  "domain",
  "keywords",
  "competitors",
  "githubRepo",
  "provider",
  "models",
  "promptCount",
  "keywordMode",
  "keywordLimit",
  "promptsPerKeyword",
  "webSearchEnabled",
  "webSearchMode",
  "maxTokens",
  "language",
  "autoDiscover",
]);

export interface UiState {
  locale?: string;
  form?: Record<string, unknown>;
  savedAt: string;
}

function statePath(): string {
  return join(runsDir(), "ui-state.json");
}

function validFormValue(value: unknown): boolean {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return true;
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function validateForm(form: unknown): Record<string, unknown> {
  if (typeof form !== "object" || form === null || Array.isArray(form)) throw new Error("form must be an object");
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(form as Record<string, unknown>)) {
    if (!FORM_KEYS.has(key)) throw new Error(`Unsupported form field "${key}". Allowed fields: ${[...FORM_KEYS].join(", ")}`);
    if (!validFormValue(value)) throw new Error(`Invalid value for form field "${key}".`);
    result[key] = value;
  }
  return result;
}

export function loadUiState(): UiState | null {
  const path = statePath();
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as Partial<UiState> | null;
    if (!parsed || typeof parsed !== "object" || typeof parsed.savedAt !== "string") return null;
    const state: UiState = { savedAt: parsed.savedAt };
    if (parsed.locale === "zh" || parsed.locale === "en") state.locale = parsed.locale;
    if (parsed.form && typeof parsed.form === "object" && !Array.isArray(parsed.form)) {
      const form: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(parsed.form)) {
        if (FORM_KEYS.has(key) && validFormValue(value)) form[key] = value;
      }
      if (Object.keys(form).length > 0) state.form = form;
    }
    return state;
  } catch {
    return null;
  }
}

export function saveUiState(patch: { locale?: unknown; form?: unknown }): UiState {
  if (typeof patch !== "object" || patch === null || Array.isArray(patch)) throw new Error("state patch must be an object");
  const current = loadUiState();
  const next: UiState = { ...(current || {}), savedAt: new Date().toISOString() };
  if (patch.locale !== undefined) {
    if (patch.locale !== "zh" && patch.locale !== "en") throw new Error('locale must be "zh" or "en".');
    next.locale = patch.locale;
  }
  if (patch.form !== undefined) {
    next.form = validateForm(patch.form);
  }
  const path = statePath();
  mkdirSync(dirname(path), { recursive: true });
  const tempPath = `${path}.tmp-${process.pid}`;
  writeFileSync(tempPath, JSON.stringify(next, null, 2) + "\n");
  renameSync(tempPath, path);
  return next;
}
