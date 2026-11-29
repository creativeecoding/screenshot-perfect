import { useState } from "react";
import {
  Braces,
  ListChecks,
  Check,
  X,
  ChevronRight,
  Copy,
  CheckCheck,
  Crosshair,
  Fingerprint,
  Trees,
  Sparkles,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { pillars, type Audit } from "@/lib/veriedit/audit";
import { buildFixPrompt } from "@/lib/veriedit/summary";
const pillarIcons = {
  target: Crosshair,
  subject: Fingerprint,
  environment: Trees,
  artifact: Sparkles,
};
export function Diagnostics({
  audit,
  tolerance,
  report,
  instruction,
}: {
  audit: Audit | null;
  tolerance: number;
  report: object | null;
  instruction: string;
}) {
  const fixPrompt = audit ? buildFixPrompt(audit, tolerance, instruction) : null;
  async function copyFix() {
    if (!fixPrompt) return;
    try {
      await navigator.clipboard.writeText(fixPrompt);
      toast.success("Fix prompt copied");
    } catch {
      toast.error("Clipboard access denied.");
    }
  }
  const [tab, setTab] = useState<"visual" | "json">("visual");
  const [copied, setCopied] = useState(false);
  const json = JSON.stringify(report, null, 2);
  async function copy() {
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      toast.success("JSON report copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Clipboard access denied. Export the report instead.");
    }
  }
  return (
    <aside className="diagnostics-panel" aria-label="Assertion breakdown">
      <div className="section-label">
        <ListChecks />
        Assertion breakdown<span className="section-index">03</span>
      </div>
      <div className="report-tabs" role="tablist" aria-label="Report format">
        <Button
          variant="ghost"
          role="tab"
          aria-selected={tab === "visual"}
          data-active={tab === "visual"}
          onClick={() => setTab("visual")}
        >
          <ListChecks size={13} />
          Visual report
        </Button>
        <Button
          variant="ghost"
          role="tab"
          aria-selected={tab === "json"}
          data-active={tab === "json"}
          onClick={() => setTab("json")}
        >
          <Braces size={13} />
          CI/CD JSON
        </Button>
      </div>
      {tab === "visual" ? (
        <>
          <div className="pillar-list">
            {pillars.map((p) => {
              const score = audit?.pillar_scores[p.id];
              const pass = score !== undefined && score >= tolerance;
              const status =
                score === undefined
                  ? "warning"
                  : score < 60
                    ? "danger"
                    : pass
                      ? "success"
                      : "warning";
              const Icon = pillarIcons[p.id];
              return (
                <div className={`pillar-card status-${status}`} key={p.id}>
                  <div className="pillar-top">
                    <Icon />
                    <span className="pillar-name text-foreground">{p.name}</span>
                    <span className="pillar-status">
                      {score === undefined ? (
                        "—"
                      ) : pass ? (
                        <>
                          <Check />
                          PASS
                        </>
                      ) : (
                        <>
                          <X />
                          {score < 60 ? "FAIL" : "WARN"}
                        </>
                      )}
                    </span>
                  </div>
                  <div className="pillar-detail">{p.detail}</div>
                  <div className="pillar-bottom">
                    <div className="score-track">
                      <div className="score-fill" style={{ width: `${score ?? 0}%` }} />
                    </div>
                    <span className="pillar-number">{score ?? "—"}%</span>
                  </div>
                </div>
              );
            })}
          </div>
          {fixPrompt && (
            <div className="fix-card" data-testid="fix-prompt">
              <div className="fix-card-head">
                <span className="flex items-center gap-1.5">
                  <Wand2 size={13} className="text-primary" />
                  Suggested Fix Prompt
                </span>
                <Button variant="ghost" size="icon" aria-label="Copy fix prompt" title="Copy fix prompt" onClick={copyFix}>
                  <Copy />
                </Button>
              </div>
              <pre>{fixPrompt}</pre>
            </div>
          )}
          <div className="checklist-title">
            Generated unit tests
            <span className="checklist-count">
              {audit
                ? `${audit.assertions.filter((a) => a.actual_pass).length}/${audit.assertions.length} passed`
                : "0 checks"}
            </span>
          </div>
          <div className="checklist">
            {audit?.assertions.map((a) => (
              <details className="assertion" key={a.id}>
                <summary>
                  {a.actual_pass ? (
                    <CheckCheck className="assertion-status status-success" />
                  ) : (
                    <X className="assertion-status status-danger" />
                  )}
                  <div>
                    <div className="assertion-question">{a.question}</div>
                    <div className="assertion-confidence">
                      {a.id}
                      <span className="mx-1.5">·</span>
                      {a.confidence}% confidence
                    </div>
                  </div>
                  <ChevronRight className="assertion-chevron" />
                </summary>
                <div className="assertion-body">
                  <div className="assertion-reason">
                    <p>{a.reasoning}</p>
                    <dl className="assertion-facts">
                      <dt>Expected</dt>
                      <dd>{a.expected}</dd>
                      <dt>Observed</dt>
                      <dd className={a.actual_pass ? "status-success" : "status-danger"}>
                        {a.actual_pass ? "Matches expectation" : "Does not match expectation"}
                      </dd>
                    </dl>
                  </div>
                </div>
              </details>
            )) ?? <p className="text-xs text-muted-foreground py-5">Awaiting visual audit</p>}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <span className="mono-tag">veriedit.report.v1</span>
            <Button
              disabled={!report}
              variant="ghost"
              size="icon"
              aria-label="Copy JSON report"
              title="Copy JSON report"
              onClick={copy}
            >
              {copied ? <Check /> : <Copy />}
            </Button>
          </div>
          <pre className="json-output">
            {report ? json : "// Run an audit to generate a report."}
          </pre>
        </>
      )}
    </aside>
  );
}
