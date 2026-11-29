import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDownToLine,
  KeyRound,
  Sun,
  Moon,
  FlaskConical,
  Sparkles,
  ChevronRight,
  CircleDot,
  ShieldCheck,
  Check,
  ClipboardCopy,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { Configuration } from "./configuration";
import { Inspector } from "./inspector";
import { Diagnostics } from "./diagnostics";
import { Settings, type ApiSettings } from "./settings";
import { getVerdict, type Audit, type Preset } from "@/lib/veriedit/audit";
import { toVisionImage, type ImageInput } from "@/lib/veriedit/images";
import { buildMarkdownSummary } from "@/lib/veriedit/summary";
import { runLiveAudit } from "@/lib/veriedit/live.functions";

function ScanMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M10 3H4v6m18-6h6v6M4 23v6h6m18-6v6h-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M9 11l7-4 7 4v10l-7 4-7-4V11z"
        fill="currentColor"
        opacity=".15"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M10 12l6 4 6-4m-6 4v8M2 16h28" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
export function Workspace({ initial }: { initial: Preset }) {
  const [mode, setMode] = useState<"demo" | "live">("demo");
  const [selected, setSelected] = useState(initial);
  const [instruction, setInstruction] = useState(initial.instruction);
  const [tolerance, setTolerance] = useState(75);
  const [demoAudit, setDemoAudit] = useState<Audit>(initial.audit);
  const [liveAudit, setLiveAudit] = useState<Audit | null>(null);
  const [before, setBefore] = useState<ImageInput | null>(null);
  const [after, setAfter] = useState<ImageInput | null>(null);
  const [settings, setSettings] = useState<ApiSettings>({ provider: "gemini", key: "" });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [light, setLight] = useState(false);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [auditId, setAuditId] = useState("ve_8f2a91");
  const [elapsed, setElapsed] = useState("2.4s");
  const [auditedInstruction, setAuditedInstruction] = useState(initial.instruction);
  const runAudit = useServerFn(runLiveAudit);
  const audit = mode === "demo" ? demoAudit : liveAudit;
  useEffect(() => {
    document.documentElement.classList.toggle("light", light);
  }, [light]);
  const report = useMemo(
    () =>
      audit
        ? {
            schema_version: "1.0",
            audit_id: auditId,
            source:
              mode === "demo"
                ? "demo-preset"
                : settings.provider === "gemini"
                  ? "gemini-2.5-flash"
                  : "gpt-4o",
            instruction: auditedInstruction,
            invariance_tolerance: tolerance,
            verdict: getVerdict(audit, tolerance),
            ...audit,
          }
        : null,
    [audit, auditId, mode, settings.provider, auditedInstruction, tolerance],
  );
  const demoBefore: ImageInput = {
    url: selected.before,
    width: 1400,
    height: 1050,
    name: `${selected.id}_before.svg`,
  };
  const demoAfter: ImageInput = {
    url: selected.after,
    width: 1400,
    height: 1050,
    name: `${selected.id}_after.svg`,
  };
  function choosePreset(p: Preset) {
    setSelected(p);
    setInstruction(p.instruction);
    setAuditedInstruction(p.instruction);
    setDemoAudit(p.audit);
    setAuditId(`ve_demo_${p.id}`);
    setElapsed("2.4s");
  }
  function changeMode(value: "demo" | "live") {
    if (loading) return;
    setMode(value);
    if (value === "demo") {
      setInstruction(selected.instruction);
      setAuditedInstruction(selected.instruction);
    } else {
      setInstruction("");
      setLiveAudit(null);
    }
  }
  function useDemoPair() {
    setBefore(demoBefore);
    setAfter(demoAfter);
    setInstruction(selected.instruction);
    setLiveAudit(null);
    toast.success("Demo images loaded for live analysis");
  }
  async function run() {
    if (mode === "live" && !settings.key) {
      setSettingsOpen(true);
      toast.info("Add your provider API key to run a live audit");
      return;
    }
    if (mode === "live" && (!before || !after)) return;
    setLoading(true);
    setStep(0);
    const start = performance.now();
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, 2)), 800);
    try {
      if (mode === "demo") {
        if (instruction !== selected.instruction) {
          setInstruction(selected.instruction);
          toast.info(
            "Demo audits use the preset instruction. Use Live VLM Audit for a custom prompt.",
          );
        }
        await pause(2450);
        setDemoAudit(selected.audit);
        setAuditedInstruction(selected.instruction);
      } else if (before && after) {
        const [beforeData, afterData] = await Promise.all([
          toVisionImage(before.url),
          toVisionImage(after.url),
        ]);
        const result = await runAudit({
          data: {
            provider: settings.provider,
            apiKey: settings.key,
            instruction,
            before: beforeData,
            after: afterData,
          },
        });
        if (!result.ok) {
          toast.error(result.error, { duration: 7000 });
          return;
        }
        setLiveAudit(result.audit);
        setAuditedInstruction(instruction);
      }
      setAuditId(`ve_${Date.now().toString(36)}`);
      setElapsed(`${((performance.now() - start) / 1000).toFixed(1)}s`);
      toast.success("Visual QA audit complete");
    } catch {
      toast.error("The audit could not be completed. Your inputs are preserved.");
    } finally {
      clearInterval(timer);
      setLoading(false);
    }
  }
  async function copyMarkdown() {
    if (!audit) return;
    try {
      await navigator.clipboard.writeText(
        buildMarkdownSummary(audit, tolerance, auditedInstruction, auditId),
      );
      toast.success("Markdown summary copied");
    } catch {
      toast.error("Clipboard access denied.");
    }
  }
  function exportReport() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `veriedit-${auditId}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("JSON report exported");
  }
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <ScanMark />
          <span className="brand-name">VeriEdit</span>
          <span className="brand-tag">Visual Regression QA</span>
        </div>
        <div className="mode-switch" aria-label="Audit mode">
          <Button
            variant="segment"
            data-active={mode === "demo"}
            aria-pressed={mode === "demo"}
            disabled={loading}
            onClick={() => changeMode("demo")}
          >
            <FlaskConical />
            Demo Presets
          </Button>
          <Button
            variant="segment"
            data-active={mode === "live"}
            aria-pressed={mode === "live"}
            disabled={loading}
            onClick={() => changeMode("live")}
          >
            <Sparkles />
            Live VLM Audit
          </Button>
        </div>
        <div className="top-actions">
          <Button
            variant="ghost"
            size="icon"
            title={light ? "Switch to dark mode" : "Switch to light mode"}
            aria-label={light ? "Switch to dark mode" : "Switch to light mode"}
            onClick={() => setLight(!light)}
          >
            {light ? <Moon /> : <Sun />}
          </Button>
          <Button variant="outline" onClick={() => setSettingsOpen(true)}>
            <KeyRound />
            <span className="settings-text">API Settings</span>
            {settings.key && <Check className="text-success" />}
          </Button>
          <Button
            variant="ghost"
            disabled={!audit || loading}
            onClick={() => void copyMarkdown()}
            title="Copy Markdown summary"
            aria-label="Copy MD"
          >
            <ClipboardCopy />
            <span className="export-label">Copy MD</span>
          </Button>
          <Button
            variant="outline"
            disabled={!audit || loading}
            onClick={exportReport}
            title="Export JSON report"
            aria-label="Export JSON Report"
          >
            <ArrowDownToLine />
            <span className="export-label">Export JSON</span>
          </Button>
        </div>
      </header>
      <div className="page-heading">
        <div>
          <h1>Visual QA workspace</h1>
          <div className="breadcrumb">
            <span>{mode === "demo" ? "Demo presets" : "Live audit"}</span>
            <ChevronRight size={11} />
            <span className="text-foreground">
              {mode === "demo" ? selected.title : "Custom image comparison"}
            </span>
          </div>
        </div>
        <div className="session-chip">
          <span className="status-dot" />
          {mode === "demo"
            ? "Demo session"
            : settings.key
              ? "Provider connected"
              : "Provider not configured"}
          <span className="ml-3 mono-tag">
            {mode === "demo"
              ? "PRESET AUDIT"
              : settings.provider === "gemini"
                ? "GEMINI 2.5 FLASH"
                : "GPT-4O"}
          </span>
        </div>
      </div>
      <main className="workspace">
        <Configuration
          mode={mode}
          selected={selected}
          onPreset={choosePreset}
          instruction={instruction}
          onInstruction={setInstruction}
          tolerance={tolerance}
          onTolerance={setTolerance}
          loading={loading}
          onRun={() => void run()}
          before={before}
          after={after}
          onBefore={(i) => {
            setBefore(i);
            setLiveAudit(null);
          }}
          onAfter={(i) => {
            setAfter(i);
            setLiveAudit(null);
          }}
          onDemoPair={useDemoPair}
        />
        <Inspector
          before={mode === "demo" ? demoBefore : before}
          after={mode === "demo" ? demoAfter : after}
          audit={audit}
          tolerance={tolerance}
          loading={loading}
          step={step}
          auditId={auditId}
          elapsed={elapsed}
        />
        <Diagnostics
          audit={audit}
          tolerance={tolerance}
          report={report}
          instruction={auditedInstruction}
        />
      </main>
      <footer className="bottom-bar">
        <span>
          <CircleDot size={11} className="text-primary" />
          All systems operational<span className="mx-2 opacity-40">/</span>
          {mode === "demo" ? "Local demo engine" : "Secure provider connection"}
        </span>
        <span className="footer-version">
          VeriEdit v1.0<span className="mx-2 opacity-40">/</span>
          <ShieldCheck size={11} />
          Visual confidence, verified.
        </span>
      </footer>
      <Settings
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onSave={setSettings}
      />
      <Toaster theme={light ? "light" : "dark"} position="bottom-right" />
    </div>
  );
}
