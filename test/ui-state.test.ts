import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadUiState, saveUiState } from "../src/store/ui-state.js";

function withTempRuns(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "niubigeo-ui-state-"));
  const saved = process.env.RUNS_DIR;
  process.env.RUNS_DIR = dir;
  try {
    run(dir);
  } finally {
    if (saved === undefined) delete process.env.RUNS_DIR;
    else process.env.RUNS_DIR = saved;
    rmSync(dir, { recursive: true, force: true });
  }
}

test("save then load round-trips locale and form", () => {
  withTempRuns(() => {
    const state = saveUiState({ locale: "en", form: { domain: "example.com", keywords: ["a", "b"], promptCount: 8, autoDiscover: true } });
    assert.equal(state.locale, "en");
    assert.equal(typeof state.savedAt, "string");
    assert.ok(!Number.isNaN(Date.parse(state.savedAt)));
    const loaded = loadUiState();
    assert.ok(loaded);
    assert.equal(loaded.locale, "en");
    assert.deepEqual(loaded.form, { domain: "example.com", keywords: ["a", "b"], promptCount: 8, autoDiscover: true });
    assert.equal(loaded.savedAt, state.savedAt);
  });
});

test("patches merge shallowly: untouched fields are kept, sent fields are replaced", () => {
  withTempRuns(() => {
    saveUiState({ locale: "en" });
    const afterForm = saveUiState({ form: { domain: "example.com" } });
    assert.equal(afterForm.locale, "en");
    assert.deepEqual(afterForm.form, { domain: "example.com" });
    const afterLocale = saveUiState({ locale: "zh" });
    assert.equal(afterLocale.locale, "zh");
    assert.deepEqual(afterLocale.form, { domain: "example.com" });
    const afterSecondForm = saveUiState({ form: { keywords: ["x"] } });
    assert.equal(afterSecondForm.locale, "zh");
    assert.deepEqual(afterSecondForm.form, { keywords: ["x"] });
  });
});

test("load returns null for missing or corrupted files", () => {
  withTempRuns((dir) => {
    assert.equal(loadUiState(), null);
    writeFileSync(join(dir, "ui-state.json"), "{not valid json");
    assert.equal(loadUiState(), null);
    writeFileSync(join(dir, "ui-state.json"), JSON.stringify({ locale: "en" }));
    assert.equal(loadUiState(), null);
  });
});

test("locale outside the whitelist is rejected", () => {
  withTempRuns(() => {
    assert.throws(() => saveUiState({ locale: "fr" }), (error) => String(error).includes("locale must be"));
    assert.equal(loadUiState(), null);
  });
});

test("unknown form fields and invalid values are rejected", () => {
  withTempRuns(() => {
    assert.throws(() => saveUiState({ form: { password: "x" } }), (error) => String(error).includes("Unsupported form field"));
    assert.throws(() => saveUiState({ form: { domain: { nested: true } } }), (error) => String(error).includes("Invalid value"));
    assert.throws(() => saveUiState({ form: { keywords: ["ok", 1] } }), (error) => String(error).includes("Invalid value"));
    assert.throws(() => saveUiState({ form: "not-an-object" }), (error) => String(error).includes("form must be an object"));
    assert.equal(loadUiState(), null);
  });
});
