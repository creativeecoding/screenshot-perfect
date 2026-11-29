import { useCallback, useState } from "react";
import { PixelDiff } from "./pixel-diff";
import {
  ArrowLeftRight,
  Columns2,
  Scan,
  Expand,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
  ShieldCheck,
  Clock3,
  Check,
  LoaderCircle,
  Image,
  CircleHelp,
  ChevronRight,
  Contrast,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { getVerdict, scoreStatus, type Audit, type Verdict } from "@/lib/veriedit/audit";
import type { ImageInput } from "@/lib/veriedit/images";

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const status = verdict === "APPROVED" ? "success" : verdict === "REJECTED" ? "danger" : "warning";
  const Icon = verdict === "APPROVED" ? ShieldCheck : AlertTriangle;
  return (
    <span className={`verdict-badge status-${status}`}>
      <Icon />
      {verdict}
    </span>
  );
}
type DriftRegion = Audit["drift_regions"][number];
function DriftOverlay({
  regions,
  image,
  clipPath,
}: {
  regions: DriftRegion[];
  image: ImageInput;
  clipPath?: string;
}) {
  const sx = image.width / 1000,
    sy = image.height / 1000;
  return (
    <svg
      className="box-overlay"
      viewBox={`0 0 ${image.width} ${image.height}`}
      preserveAspectRatio="xMidYMid meet"
      style={clipPath ? { clipPath } : undefined}
      aria-label="Detected drift regions"
    >
      {regions.map((r, i) => (
        <rect
          key={i}
          className={`drift-box ${r.severity === "critical" ? "critical" : ""}`}
          x={r.box_2d[1] * sx}
          y={r.box_2d[0] * sy}
          width={(r.box_2d[3] - r.box_2d[1]) * sx}
          height={(r.box_2d[2] - r.box_2d[0]) * sy}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}
export function Inspector({
  before,
  after,
  audit,
  tolerance,
  loading,
  step,
  auditId,
  elapsed,
}: {
  before: ImageInput | null;
  after: ImageInput | null;
  audit: Audit | null;
  tolerance: number;
  loading: boolean;
  step: number;
  auditId: string;
  elapsed: string;
}) {
  const [view, setView] = useState<"split" | "side" | "drift" | "pixel">("split");
  const [sensitivity, setSensitivity] = useState(80);
  const [changedPct, setChangedPct] = useState<number | null>(null);
  const onStats = useCallback((p: number | null) => setChangedPct(p), []);
  const [split, setSplit] = useState(50);
  const [showBoxes, setShowBoxes] = useState(true);
  const [zoom, setZoom] = useState(false);
  const verdict = audit ? getVerdict(audit, tolerance) : null;
  const drift = audit?.drift_regions ?? [];
  const warning = verdict === "NEEDS REVIEW",
    rejected = verdict === "REJECTED";
  const status = rejected ? "danger" : warning ? "warning" : "success";
  const failedAssertions = audit?.assertions.filter((a) => !a.actual_pass) ?? [];
  const summaryTitle = rejected
    ? "Critical regression detected."
    : warning
      ? "Some checks need a closer look."
      : audit
        ? "Edit is within release tolerance."
        : "Your next audit is ready.";
  const summaryReason =
    rejected || warning
      ? (failedAssertions[0]?.reasoning ??
        "One or more diagnostic pillars fall below your selected invariance tolerance. Review the report before release.")
      : audit
        ? drift.length > 0
          ? "Detected drift is within your selected tolerance. Flagged regions remain available for inspection."
          : "The requested mutation is accurate. Subject details and the surrounding scene remain intact."
        : "Upload both images and run an audit to generate the visual report.";
  const loadingSteps = [
    "Decomposing prompt into assertions",
    "Scanning pixel & semantic invariance",
    "Mapping drift regions",
  ];
  return (
    <section className="inspector-panel" aria-label="Visual inspector">
      <div className="inspector-title">
        <div className="section-label">
          <Scan />
          Visual inspector<span className="section-index">02</span>
        </div>
        <span className="mono-tag">{auditId}</span>
      </div>
      <div className="metrics">
        <div className="metric">
          <div className="metric-label">
            Release verdict
            <CircleHelp size={10} />
          </div>
          {verdict ? (
            <VerdictBadge verdict={verdict} />
          ) : (
            <span className="mono-tag">AWAITING AUDIT</span>
          )}
          <div className="metric-caption">
            {rejected
              ? "Critical regression detected"
              : warning
                ? "Collateral drift detected"
                : audit
                  ? "All checks within tolerance"
                  : "No report generated"}
          </div>
        </div>
        <div className="metric">
          <div className="metric-label">
            Edit accuracy
            <CircleHelp size={10} />
          </div>
          <div
            className={`metric-score status-${audit ? scoreStatus(audit.edit_accuracy_score) : "success"}`}
          >
            {audit?.edit_accuracy_score ?? "—"}
            <small>%</small>
          </div>
          <div className="metric-caption">Requested change</div>
        </div>
        <div className="metric">
          <div className="metric-label">
            Scene invariance
            <CircleHelp size={10} />
          </div>
          <div
            className={`metric-score status-${audit ? scoreStatus(audit.scene_invariance_score) : "success"}`}
          >
            {audit?.scene_invariance_score ?? "—"}
            <small>%</small>
          </div>
          <div className="metric-caption">Unchanged regions</div>
        </div>
      </div>
      <div className="inspector-toolbar">
        <div className="view-tabs" role="tablist" aria-label="Comparison view">
          <Button
            variant="segment"
            role="tab"
            aria-selected={view === "split"}
            data-active={view === "split"}
            onClick={() => setView("split")}
          >
            <ArrowLeftRight />
            Split slider
          </Button>
          <Button
            variant="segment"
            role="tab"
            aria-selected={view === "side"}
            data-active={view === "side"}
            onClick={() => setView("side")}
          >
            <Columns2 />
            Side by side
          </Button>
          <Button
            variant="segment"
            role="tab"
            aria-selected={view === "drift"}
            data-active={view === "drift"}
            onClick={() => setView("drift")}
          >
            <Scan />
            Drift map
            {drift.length > 0 && <span className="font-mono text-warning">{drift.length}</span>}
          </Button>
          <Button
            variant="segment"
            role="tab"
            aria-selected={view === "pixel"}
            data-active={view === "pixel"}
            onClick={() => setView("pixel")}
          >
            <Contrast />
            Pixel diff
          </Button>
        </div>
        <div className="inspector-tools">
          <Button
            variant="ghost"
            size="icon"
            title={zoom ? "Zoom out to fit" : "View at 100%"}
            aria-label={zoom ? "Zoom out to fit" : "View at 100%"}
            onClick={() => setZoom(!zoom)}
          >
            {zoom ? <ZoomOut /> : <ZoomIn />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="Fit image"
            aria-label="Fit image"
            onClick={() => setZoom(false)}
          >
            <Expand />
          </Button>
        </div>
      </div>
      <div
        className={`image-stage ${zoom ? "zoomed" : ""}`}
        style={after ? { aspectRatio: `${after.width} / ${after.height}` } : undefined}
      >
        {before && after ? (
          <div className="scene-content">
            {view === "pixel" ? (
              <>
                <PixelDiff before={before} after={after} sensitivity={sensitivity} onStats={onStats} />
                <span className="image-label label-after">
                  PIXEL DIFF{changedPct !== null ? ` · ${changedPct.toFixed(1)}% changed` : ""}
                </span>
                {showBoxes && drift.length > 0 && <DriftOverlay regions={drift} image={after} />}
              </>
            ) : view === "side" ? (
              <div className="side-by-side">
                <div className="side-image">
                  <img src={before.url} alt="Original image before edit" />
                  <span className="image-label label-before">BEFORE</span>
                </div>
                <div className="side-image">
                  <img src={after.url} alt="Edited image after edit" />
                  <span className="image-label label-after">AFTER</span>
                  {showBoxes && drift.length > 0 && <DriftOverlay regions={drift} image={after} />}
                </div>
              </div>
            ) : (
              <>
                <img className="comparison-image" src={after.url} alt="Edited image after edit" />
                {view === "split" && (
                  <>
                    <img
                      className="comparison-image"
                      src={before.url}
                      alt="Original image before edit"
                      style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                    />
                    {showBoxes && drift.length > 0 && (
                      <DriftOverlay
                        regions={drift}
                        image={after}
                        clipPath={`inset(0 0 0 ${split}%)`}
                      />
                    )}
                    <span className="image-label label-before">BEFORE</span>
                    <span className="image-label label-after">AFTER</span>
                    <input
                      className="compare-range"
                      aria-label="Before and after comparison"
                      type="range"
                      min={0}
                      max={100}
                      value={split}
                      onChange={(e) => setSplit(Number(e.target.value))}
                    />
                    <div className="compare-divider" style={{ left: `${split}%` }}>
                      <div className="compare-handle">
                        <ArrowLeftRight size={15} />
                      </div>
                    </div>
                  </>
                )}
                {view === "drift" && (
                  <>
                    <span className="image-label label-after">AFTER · DRIFT MAP</span>
                    {showBoxes && (
                      <>
                        <DriftOverlay regions={drift} image={after} />
                        {drift.map((r, i) => (
                          <span
                            key={i}
                            className={`drift-label ${r.severity === "critical" ? "critical" : ""}`}
                            style={{
                              left: `${Math.min(r.box_2d[1] / 10, 50)}%`,
                              top: `${Math.max(5, r.box_2d[0] / 10 - 7)}%`,
                            }}
                          >
                            {r.label}
                          </span>
                        ))}
                      </>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="empty-stage">
            <Image />
            <span>{after ? "Add the original image" : "Awaiting image pair"}</span>
          </div>
        )}
        {loading && (
          <div className="loading-overlay" role="status">
            <Scan className="spin" />
            <div className="loading-steps">
              {loadingSteps.map((text, i) => (
                <span key={text} className={step === i ? "current" : ""}>
                  {step > i ? (
                    <Check />
                  ) : step === i ? (
                    <LoaderCircle className="spin" />
                  ) : (
                    <span>{i + 1}.</span>
                  )}
                  {text}…
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="image-footer">
        {view === "pixel" && before && after && (
          <div className="diff-controls">
            <label className="flex items-center gap-2">
              <span>Sensitivity</span>
              <input
                type="range"
                min={1}
                max={100}
                value={sensitivity}
                aria-label="Pixel diff sensitivity"
                onChange={(e) => setSensitivity(Number(e.target.value))}
              />
              <span className="font-mono">{sensitivity}</span>
            </label>
            <span className="diff-legend">
              <i style={{ background: "#ff00ff" }} />
              brighter
              <i style={{ background: "#00ffff" }} />
              darker
            </span>
          </div>
        )}
        <label>
          <Switch
            aria-label="Show drift bounding boxes"
            checked={showBoxes}
            onCheckedChange={setShowBoxes}
          />
          <span>Show drift bounding boxes</span>
        </label>
        <div className="file-metadata">
          {after ? `${after.width} × ${after.height}` : "—"}
          <span>·</span>
          <Button variant="ghost" className="h-5 px-1 text-[9px]" onClick={() => setZoom(!zoom)}>
            {zoom ? "100%" : "Fit"}
          </Button>
        </div>
      </div>
      <div className="finding">
        <div className="finding-header">
          <div className="section-label">Audit summary</div>
          <span className={`mono-tag status-${status}`}>
            {audit
              ? `${drift.length} ${drift.length === 1 ? "region" : "regions"} flagged`
              : "Not run"}
          </span>
        </div>
        <div className="finding-row">
          {verdict === "APPROVED" ? (
            <ShieldCheck className="status-success" />
          ) : (
            <AlertTriangle className={`status-${audit ? status : "warning"}`} />
          )}
          <div>
            <h3>{summaryTitle}</h3>
            <p>{summaryReason}</p>
          </div>
          {verdict && (
            <span className={`verdict-badge status-${status}`}>
              {rejected ? "BLOCK RELEASE" : warning ? "REVIEW REQUIRED" : "RELEASE READY"}
            </span>
          )}
        </div>
        <div className="audit-timing">
          <span>
            <Clock3 size={11} />
            {audit ? `Audit completed in ${elapsed}` : "No audit completed"}
          </span>
          <span>
            {audit ? `${audit.assertions.length} assertions evaluated` : "—"}
            <ChevronRight size={10} />
          </span>
        </div>
      </div>
    </section>
  );
}
