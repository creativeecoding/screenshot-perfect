import { describe, it, expect } from "vitest";
import { auditSchema, getVerdict, TOLERANCES } from "@/lib/veriedit/audit";
import { presets } from "@/lib/veriedit/presets";
import { MAX_IMAGE_BYTES } from "@/lib/veriedit/images";
function preset(id: string) {
  const p = presets.find((p) => p.id === id);
  if (!p) throw new Error("Missing preset");
  return p;
}
describe("VeriEdit release policy", () => {
  it("uses strict 90%, balanced 75%, and lenient 60% thresholds", () => {
    expect(TOLERANCES).toEqual({ Strict: 90, Balanced: 75, Lenient: 60 });
  });
  it("flags the sneaker shadow drift for review at balanced tolerance", () => {
    expect(getVerdict(preset("colorway").audit, 75)).toBe("NEEDS REVIEW");
  });
  it("approves the clean marble material edit at strict tolerance", () => {
    expect(getVerdict(preset("interior").audit, 90)).toBe("APPROVED");
  });
  it("rejects warped label typography even at lenient tolerance", () => {
    expect(getVerdict(preset("packaging").audit, 60)).toBe("REJECTED");
  });
  it("recalculates a warning verdict when tolerance becomes lenient", () => {
    expect(getVerdict(preset("colorway").audit, 60)).toBe("APPROVED");
  });
  it("keeps normalized drift coordinates inside 0-1000", () => {
    expect(
      auditSchema.safeParse({
        ...preset("colorway").audit,
        drift_regions: [{ label: "Bad region", severity: "warning", box_2d: [0, 0, 1050, 500] }],
      }).success,
    ).toBe(false);
  });
  it("rejects reversed bounding boxes", () => {
    expect(
      auditSchema.safeParse({
        ...preset("colorway").audit,
        drift_regions: [{ label: "Bad region", severity: "warning", box_2d: [500, 500, 200, 200] }],
      }).success,
    ).toBe(false);
  });
  it("limits uploads to 10 MB", () => {
    expect(MAX_IMAGE_BYTES).toBe(10 * 1024 * 1024);
  });
  it("accepts all complete preset reports", () => {
    for (const p of presets) expect(auditSchema.safeParse(p.audit).success).toBe(true);
  });
});
import { scoreStatus } from "@/lib/veriedit/audit";
describe("metric score colors", () => {
  it("is green at 85 and above", () => expect(scoreStatus(85)).toBe("success"));
  it("is amber from 70 to 84", () => {
    expect(scoreStatus(70)).toBe("warning");
    expect(scoreStatus(84)).toBe("warning");
  });
  it("is red below 70", () => expect(scoreStatus(69)).toBe("danger"));
});

import { buildFixPrompt, buildMarkdownSummary } from "@/lib/veriedit/summary";
describe("summary helpers", () => {
  it("fix prompt only for flagged audits", () => {
    for (const p of presets) {
      const fix = buildFixPrompt(p.audit, 75, p.instruction);
      if (getVerdict(p.audit, 75) === "APPROVED") expect(fix).toBeNull();
      else {
        expect(fix).toContain(p.instruction);
        p.audit.drift_regions.forEach((r) => expect(fix).toContain(r.label.toLowerCase()));
      }
    }
  });
  it("markdown summary includes verdict and tolerance", () => {
    const p = presets[0]!;
    const md = buildMarkdownSummary(p.audit, 75, p.instruction, "ve_x");
    expect(md).toContain(getVerdict(p.audit, 75));
    expect(md).toContain("**Tolerance:** 75%");
  });
});
