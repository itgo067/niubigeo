import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clearPlanDraft, loadPlanDraft, savePlanDraft } from "../src/store/plan-draft.js";
import { entityFromInput } from "../src/utils/domain.js";
import type { AuditPlan } from "../src/core/types.js";

function minimalPlan(domain = "example.com"): AuditPlan {
  return {
    id: "plan-test-1",
    submittedDomain: domain,
    target: entityFromInput({ type: "target", domain, name: "Example" }),
    competitors: [entityFromInput({ type: "competitor", domain: "competitor.com" })],
    prompts: [
      { id: "p-1", type: "scenario", topic: "custom", language: "en", text: "best tools for example use case", enabled: true },
    ],
    providerTargets: [{ providerId: "openrouter", model: "openai/gpt-4o-mini", webSearchEnabled: false }],
    language: "en",
    autoDiscover: true,
    promptSetId: "v1-testhash",
    promptSetHash: "testhash",
    promptSetVersion: "v1",
    analysisRulesVersion: "v1",
    runCountPerPrompt: 1,
    plannedAt: "2026-09-07T00:00:00.000Z",
    estimate: { enabledPromptCount: 1, disabledPromptCount: 0, providerTargetCount: 1, providerRunCount: 1 },
  };
}

function withTempRuns(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "niubigeo-plan-draft-"));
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

test("save then load round-trips the draft", () => {
  withTempRuns(() => {
    const plan = minimalPlan();
    savePlanDraft(plan);
    const draft = loadPlanDraft();
    assert.ok(draft);
    assert.equal(draft.submittedDomain, "example.com");
    assert.equal(typeof draft.savedAt, "string");
    assert.ok(!Number.isNaN(Date.parse(draft.savedAt)));
    assert.deepEqual(draft.plan, plan);
  });
});

test("saving a newer plan overwrites the previous draft", () => {
  withTempRuns(() => {
    savePlanDraft(minimalPlan("first.com"));
    savePlanDraft(minimalPlan("second.com"));
    assert.equal(loadPlanDraft()?.submittedDomain, "second.com");
  });
});

test("load returns null when no draft file exists", () => {
  withTempRuns(() => {
    assert.equal(loadPlanDraft(), null);
  });
});

test("clear removes the draft and ignores a missing file", () => {
  withTempRuns(() => {
    clearPlanDraft();
    savePlanDraft(minimalPlan());
    assert.ok(loadPlanDraft());
    clearPlanDraft();
    assert.equal(loadPlanDraft(), null);
  });
});

test("corrupted draft file returns null", () => {
  withTempRuns((dir) => {
    writeFileSync(join(dir, "plan-draft.json"), "{not valid json");
    assert.equal(loadPlanDraft(), null);
    writeFileSync(join(dir, "plan-draft.json"), JSON.stringify({ savedAt: 123 }));
    assert.equal(loadPlanDraft(), null);
  });
});
