import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { saveStoredKeys, storedKeyValue } from "../src/config/keystore.js";
import { hasProviderKey, openAICompatibleBaseUrl, resolveProviderKey } from "../src/config/env.js";

const PROVIDER_ENV_NAMES = [
  "OPENROUTER_API_KEY",
  "OPENROUTER_KEY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "GEMINI_API_KEY",
  "PERPLEXITY_API_KEY",
  "DEEPSEEK_API_KEY",
  "OPENAI_COMPATIBLE_API_KEY",
  "OPENAI_COMPATIBLE_BASE_URL",
  "OPENAI_COMPATIBLE_BASEURL",
];

function withTempKeystore(run: (keysFile: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "niubigeo-keystore-"));
  const keysFile = join(dir, "provider-keys.json");
  const saved: Record<string, string | undefined> = {};
  for (const name of [...PROVIDER_ENV_NAMES, "KEYS_FILE", "RUNS_DIR"]) {
    saved[name] = process.env[name];
    delete process.env[name];
  }
  process.env.KEYS_FILE = keysFile;
  try {
    run(keysFile);
  } finally {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    rmSync(dir, { recursive: true, force: true });
  }
}

test("saving a provider key makes hasProviderKey true", () => {
  withTempKeystore((keysFile) => {
    assert.equal(hasProviderKey("openai"), false);
    saveStoredKeys({ OPENAI_API_KEY: "  sk-test-openai  " });
    assert.equal(hasProviderKey("openai"), true);
    assert.equal(storedKeyValue("OPENAI_API_KEY"), "sk-test-openai");
    assert.equal(resolveProviderKey("openai"), "sk-test-openai");
    assert.equal(statSync(keysFile).mode & 0o777, 0o600);
  });
});

test("empty string deletes a stored key", () => {
  withTempKeystore(() => {
    saveStoredKeys({ GEMINI_API_KEY: "gem-key" });
    assert.equal(hasProviderKey("gemini"), true);
    saveStoredKeys({ GEMINI_API_KEY: "   " });
    assert.equal(hasProviderKey("gemini"), false);
    assert.equal(storedKeyValue("GEMINI_API_KEY"), undefined);
  });
});

test("unsupported key names are rejected", () => {
  withTempKeystore(() => {
    assert.throws(() => saveStoredKeys({ SOME_RANDOM_SECRET: "x" }), (error) => String(error).includes("Unsupported key"));
    assert.throws(() => saveStoredKeys({ OPENAI_API_KEY: "ok", OPENAI_COMPATIBLE_BASEURL: "x" }), (error) => String(error).includes("Unsupported key"));
    assert.equal(storedKeyValue("SOME_RANDOM_SECRET"), undefined);
  });
});

test("direct env variable wins over the stored key", () => {
  withTempKeystore(() => {
    saveStoredKeys({ ANTHROPIC_API_KEY: "stored-key" });
    process.env.ANTHROPIC_API_KEY = "env-key";
    assert.equal(resolveProviderKey("anthropic"), "env-key");
    assert.equal(hasProviderKey("anthropic"), true);
    delete process.env.ANTHROPIC_API_KEY;
    assert.equal(resolveProviderKey("anthropic"), "stored-key");
  });
});

test("stored openai-compatible base url and key satisfy hasProviderKey", () => {
  withTempKeystore(() => {
    saveStoredKeys({ OPENAI_COMPATIBLE_API_KEY: "compat-key" });
    assert.equal(hasProviderKey("openai-compatible"), false);
    saveStoredKeys({ OPENAI_COMPATIBLE_BASE_URL: "https://api.example.com/v1" });
    assert.equal(openAICompatibleBaseUrl(), "https://api.example.com/v1");
    assert.equal(hasProviderKey("openai-compatible"), true);
  });
});
