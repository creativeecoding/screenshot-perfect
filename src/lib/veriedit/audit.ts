import { z } from "zod";

export const categorySchema = z.enum(["target", "subject", "environment", "artifact"]);
export type Category = z.infer<typeof categorySchema>;
export const auditSchema = z.object({
  edit_accuracy_score: z.number().min(0).max(100),
  scene_invariance_score: z.number().min(0).max(100),
  pillar_scores: z.object({
    target: z.number().min(0).max(100),
    subject: z.number().min(0).max(100),
    environment: z.number().min(0).max(100),
    artifact: z.number().min(0).max(100),
  }),
  assertions: z
    .array(
      z.object({
        id: z.string(),
        category: categorySchema,
        question: z.string(),
        expected: z.string(),
        actual_pass: z.boolean(),
        confidence: z.number().min(0).max(100),
        reasoning: z.string(),
      }),
    )
    .min(1)
    .max(20),
  drift_regions: z
    .array(
      z.object({
        label: z.string(),
        severity: z.enum(["warning", "critical"]),
        box_2d: z
          .tuple([
            z.number().min(0).max(1000),
            z.number().min(0).max(1000),
            z.number().min(0).max(1000),
            z.number().min(0).max(1000),
          ])
          .refine(([y1, x1, y2, x2]) => y2 > y1 && x2 > x1, "Invalid bounding box"),
      }),
    )
    .max(20),
});
export type Audit = z.infer<typeof auditSchema>;
export type Verdict = "APPROVED" | "NEEDS REVIEW" | "REJECTED";
export const TOLERANCES = { Strict: 90, Balanced: 75, Lenient: 60 } as const;
export function getVerdict(audit: Audit, tolerance: number): Verdict {
  if (
    audit.pillar_scores.target < 60 ||
    audit.pillar_scores.subject < 60 ||
    audit.pillar_scores.artifact < 60 ||
    audit.drift_regions.some((r) => r.severity === "critical")
  )
    return "REJECTED";
  if (
    audit.scene_invariance_score < tolerance ||
    Object.values(audit.pillar_scores).some((score) => score < tolerance)
  )
    return "NEEDS REVIEW";
  return "APPROVED";
}
export const pillars: { id: Category; name: string; detail: string }[] = [
  { id: "target", name: "Target Mutation", detail: "Requested edit accuracy" },
  { id: "subject", name: "Subject & Brand Lock", detail: "Geometry, logos & typography" },
  { id: "environment", name: "Environment Invariance", detail: "Background, lighting & framing" },
  { id: "artifact", name: "Artifact Scan", detail: "Visual defects & hallucinations" },
];
export type Preset = {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  instruction: string;
  before: string;
  after: string;
  audit: Audit;
};
export function makeReport(audit: Audit, tolerance: number, instruction: string, source: string) {
  return {
    schema_version: "1.0",
    audit_id: `ve_${Date.now().toString(36)}`,
    source,
    instruction,
    invariance_tolerance: tolerance,
    verdict: getVerdict(audit, tolerance),
    ...audit,
  };
}
export type ScoreStatus = "success" | "warning" | "danger";
/** Color a single score by its own value: >=85 success, 70-84 warning, <70 danger. */
export function scoreStatus(score: number): ScoreStatus {
  return score >= 85 ? "success" : score >= 70 ? "warning" : "danger";
}
