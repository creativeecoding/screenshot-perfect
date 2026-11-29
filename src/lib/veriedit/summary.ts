import { getVerdict, pillars, type Audit } from "./audit";

/** Builds a corrective prompt for flagged audits; returns null when the audit is APPROVED. */
export function buildFixPrompt(audit: Audit, tolerance: number, instruction: string): string | null {
  if (getVerdict(audit, tolerance) === "APPROVED") return null;
  const lines = [instruction.trim() || "Apply the requested edit."];
  const failed = audit.assertions.filter((a) => !a.actual_pass);
  const constraints = [
    ...failed.map((a) => `- ${a.expected.replace(/\.$/, "")}.`),
    ...audit.drift_regions.map((r) => `- Do not alter the ${r.label.toLowerCase()} region; keep it identical to the original.`),
  ];
  if (constraints.length) lines.push("", "Strictly preserve the following:", ...constraints);
  lines.push("", "Change nothing else: keep geometry, logos, typography, lighting, background and framing identical to the original image.");
  return lines.join("\n");
}

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

/** Markdown QA summary for pull requests and chat threads. */
export function buildMarkdownSummary(audit: Audit, tolerance: number, instruction: string, auditId: string): string {
  const verdict = getVerdict(audit, tolerance);
  const row = (name: string, score: number) =>
    `| ${name} | ${score}% | ${score >= tolerance ? "✅ Pass" : score < 60 ? "❌ Fail" : "⚠️ Warn"} |`;
  const out = [
    `## VeriEdit QA — ${verdict}`,
    "",
    `**Instruction:** ${cell(instruction || "—")}`,
    `**Audit:** \`${auditId}\` · **Tolerance:** ${tolerance}%`,
    "",
    "| Metric | Score | Status |",
    "| --- | --- | --- |",
    row("Edit accuracy", audit.edit_accuracy_score),
    row("Scene invariance", audit.scene_invariance_score),
    ...pillars.map((p) => row(p.name, audit.pillar_scores[p.id])),
    "",
    "### Flagged drift",
  ];
  if (audit.drift_regions.length === 0) out.push("", "No drift regions flagged.");
  else
    out.push(
      "",
      "| Region | Severity | Box [ymin, xmin, ymax, xmax] |",
      "| --- | --- | --- |",
      ...audit.drift_regions.map((r) => `| ${cell(r.label)} | ${r.severity} | ${r.box_2d.join(", ")} |`),
    );
  const failed = audit.assertions.filter((a) => !a.actual_pass);
  out.push("", `**Assertions:** ${audit.assertions.length - failed.length}/${audit.assertions.length} passed`);
  failed.forEach((a) => out.push(`- ❌ ${cell(a.question)}`));
  return out.join("\n");
}
