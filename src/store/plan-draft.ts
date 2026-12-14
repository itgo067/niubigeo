import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { runsDir } from "../config/env.js";
import type { AuditPlan } from "../core/types.js";

export interface PlanDraft {
  savedAt: string;
  submittedDomain: string;
  plan: AuditPlan;
}

function draftPath(): string {
  return join(runsDir(), "plan-draft.json");
}

export function savePlanDraft(plan: AuditPlan): void {
  const draft: PlanDraft = {
    savedAt: new Date().toISOString(),
    submittedDomain: plan.submittedDomain,
    plan,
  };
  const path = draftPath();
  mkdirSync(dirname(path), { recursive: true });
  const tempPath = `${path}.tmp-${process.pid}`;
  writeFileSync(tempPath, JSON.stringify(draft, null, 2) + "\n");
  renameSync(tempPath, path);
}

export function loadPlanDraft(): PlanDraft | null {
  const path = draftPath();
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as Partial<PlanDraft> | null;
    if (!parsed || typeof parsed !== "object" || typeof parsed.savedAt !== "string" || !parsed.plan) return null;
    const plan = parsed.plan as AuditPlan;
    return {
      savedAt: parsed.savedAt,
      submittedDomain: typeof parsed.submittedDomain === "string" ? parsed.submittedDomain : plan.submittedDomain,
      plan,
    };
  } catch {
    return null;
  }
}

export function clearPlanDraft(): void {
  try {
    unlinkSync(draftPath());
  } catch {
    // ignore a missing draft file
  }
}
