import { useState, type DragEvent } from "react";
import {
  SlidersHorizontal,
  CircleCheck,
  ImagePlus,
  ArrowUpRight,
  Scan,
  LoaderCircle,
  LockKeyhole,
  CircleHelp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { presets } from "@/lib/veriedit/presets";
import { TOLERANCES, type Preset } from "@/lib/veriedit/audit";
import { readImage, type ImageInput } from "@/lib/veriedit/images";
function UploadZone({
  label,
  image,
  onChange,
}: {
  label: string;
  image: ImageInput | null;
  onChange: (image: ImageInput) => void;
}) {
  const [dragging, setDragging] = useState(false);
  async function upload(file: File | undefined) {
    if (!file) return;
    try {
      onChange(await readImage(file));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Image upload failed");
    }
  }
  function drop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    void upload(e.dataTransfer.files[0]);
  }
  return (
    <label
      className={`upload-zone ${dragging ? "dragging" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label={label}
        onChange={(e) => void upload(e.target.files?.[0])}
      />
      {image ? <img src={image.url} alt={label} /> : <ImagePlus />}
      <div className="upload-name">{label}</div>
      <div className="upload-detail">
        {image
          ? `${image.width} × ${image.height} · Replace image`
          : "PNG, JPG, WEBP · up to 10 MB"}
      </div>
    </label>
  );
}
export function Configuration({
  mode,
  selected,
  onPreset,
  instruction,
  onInstruction,
  tolerance,
  onTolerance,
  onRun,
  loading,
  before,
  after,
  onBefore,
  onAfter,
  onDemoPair,
}: {
  mode: "demo" | "live";
  selected: Preset;
  onPreset: (p: Preset) => void;
  instruction: string;
  onInstruction: (s: string) => void;
  tolerance: number;
  onTolerance: (n: number) => void;
  onRun: () => void;
  loading: boolean;
  before: ImageInput | null;
  after: ImageInput | null;
  onBefore: (i: ImageInput) => void;
  onAfter: (i: ImageInput) => void;
  onDemoPair: () => void;
}) {
  return (
    <aside className="config-panel" aria-label="Audit configuration">
      <div className="section-label">
        <SlidersHorizontal />
        Audit configuration<span className="section-index">01</span>
      </div>
      <div>
        <div className="field-heading">
          {mode === "demo" ? "Demo presets" : "Image inputs"}
          {mode === "demo" ? (
            <span className="mono-tag">3 SCENARIOS</span>
          ) : (
            <Button variant="ghost" className="h-5 px-0 text-[10px]" onClick={onDemoPair}>
              Use demo pair
              <ArrowUpRight size={11} />
            </Button>
          )}
        </div>
        {mode === "demo" ? (
          <div className="preset-list">
            {presets.map((p) => (
              <Button
                key={p.id}
                variant="preset"
                disabled={loading}
                data-active={selected.id === p.id}
                className="preset-card h-auto"
                onClick={() => onPreset(p)}
              >
                <img className="preset-image" src={p.after} alt="" />
                <span>
                  <span className="preset-title">{p.title}</span>
                  <span className="preset-subtitle">{p.subtitle}</span>
                </span>
                {selected.id === p.id && <CircleCheck className="preset-selected" />}
              </Button>
            ))}
          </div>
        ) : (
          <div className="upload-list">
            <UploadZone label="Original / Before Image" image={before} onChange={onBefore} />
            <UploadZone label="Edited / After Image" image={after} onChange={onAfter} />
          </div>
        )}
      </div>
      <div>
        <label htmlFor="edit-instruction" className="field-heading">
          Edit instruction
          <CircleHelp size={12} className="text-muted-foreground" />
        </label>
        <textarea
          id="edit-instruction"
          className="prompt-area"
          value={instruction}
          disabled={loading}
          onChange={(e) => onInstruction(e.target.value)}
          maxLength={4000}
          placeholder="Enter the instruction used to edit your image…"
        />
        <div className="prompt-foot">
          <span>Original image-edit prompt</span>
          <span className="font-mono">{instruction.length} / 4000</span>
        </div>
      </div>
      <div>
        <div className="field-heading">
          Invariance tolerance<span className="tolerance-value">{tolerance}%</span>
        </div>
        <Slider
          aria-label="Invariance tolerance"
          min={60}
          max={90}
          step={1}
          value={[tolerance]}
          disabled={loading}
          onValueChange={(v) => {
            if (v[0] !== undefined) onTolerance(v[0]);
          }}
        />
        <div className="tolerance-options">
          {Object.entries(TOLERANCES)
            .reverse()
            .map(([label, value]) => (
              <Button
                key={label}
                variant="segment"
                data-active={tolerance === value}
                disabled={loading}
                onClick={() => onTolerance(value)}
              >
                {label}
                <span>{value}%</span>
              </Button>
            ))}
        </div>
      </div>
      <div className="run-area">
        <Button
          variant="audit"
          className="run-button"
          disabled={
            loading || instruction.trim().length < 5 || (mode === "live" && (!before || !after))
          }
          onClick={onRun}
        >
          {loading ? <LoaderCircle className="spin" /> : <Scan />}
          {loading ? "Running visual audit…" : "Run Visual QA Audit"}
          {!loading && <ArrowUpRight className="ml-auto" />}
        </Button>
        <div className="run-note">
          <LockKeyhole size={10} />
          {mode === "demo"
            ? "Demo mode · no API key required"
            : "Images sent securely to your provider"}
        </div>
      </div>
    </aside>
  );
}
