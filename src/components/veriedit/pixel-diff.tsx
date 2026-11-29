import { useEffect, useRef, useState } from "react";
import type { ImageInput } from "@/lib/veriedit/images";

function load(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image could not be loaded"));
    img.src = url;
  });
}
type Diff = { w: number; h: number; gray: Uint8ClampedArray; mag: Uint8ClampedArray; sign: Int8Array };

export function PixelDiff({ before, after, sensitivity, onStats }: {
  before: ImageInput; after: ImageInput; sensitivity: number; onStats: (pct: number | null) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [diff, setDiff] = useState<Diff | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setDiff(null);
    setError(false);
    Promise.all([load(before.url), load(after.url)])
      .then(([a, b]) => {
        if (cancelled) return;
        const ratio = Math.min(1, 1000 / Math.max(b.naturalWidth, b.naturalHeight));
        const w = Math.max(1, Math.round(b.naturalWidth * ratio)), h = Math.max(1, Math.round(b.naturalHeight * ratio));
        const off = document.createElement("canvas");
        off.width = w; off.height = h;
        const ctx = off.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("no ctx");
        ctx.drawImage(a, 0, 0, w, h);
        const pa = ctx.getImageData(0, 0, w, h).data;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(b, 0, 0, w, h);
        const pb = ctx.getImageData(0, 0, w, h).data;
        const n = w * h, gray = new Uint8ClampedArray(n), mag = new Uint8ClampedArray(n), sign = new Int8Array(n);
        for (let i = 0; i < n; i++) {
          const o = i * 4;
          const ra = pa[o] ?? 0, ga = pa[o + 1] ?? 0, ba = pa[o + 2] ?? 0;
          const rb = pb[o] ?? 0, gb = pb[o + 1] ?? 0, bb = pb[o + 2] ?? 0;
          mag[i] = (Math.abs(rb - ra) + Math.abs(gb - ga) + Math.abs(bb - ba)) / 3;
          gray[i] = 0.299 * rb + 0.587 * gb + 0.114 * bb;
          sign[i] = rb + gb + bb >= ra + ga + ba ? 1 : -1;
        }
        setDiff({ w, h, gray, mag, sign });
      })
      .catch(() => !cancelled && setError(true));
    return () => { cancelled = true; };
  }, [before.url, after.url]);
  useEffect(() => {
    const el = canvas.current;
    if (!diff || !el) { onStats(null); return; }
    el.width = diff.w; el.height = diff.h;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(diff.w, diff.h);
    const threshold = 101 - sensitivity;
    let changed = 0;
    for (let i = 0; i < diff.mag.length; i++) {
      const o = i * 4, m = diff.mag[i] ?? 0;
      if (m >= threshold) {
        changed++;
        const k = Math.min(1, 0.55 + m / 255);
        // magenta = brighter in AFTER, cyan = darker in AFTER
        if ((diff.sign[i] ?? 1) > 0) { img.data[o] = 255 * k; img.data[o + 1] = 0; img.data[o + 2] = 255 * k; }
        else { img.data[o] = 0; img.data[o + 1] = 255 * k; img.data[o + 2] = 255 * k; }
      } else {
        const g = (diff.gray[i] ?? 0) * 0.28;
        img.data[o] = g; img.data[o + 1] = g; img.data[o + 2] = g;
      }
      img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    onStats((changed / diff.mag.length) * 100);
  }, [diff, sensitivity, onStats]);
  if (error) return <div className="empty-stage"><span>Pixel diff unavailable for these images</span></div>;
  return <canvas ref={canvas} className="comparison-image" aria-label="Pixel difference heatmap" data-testid="pixel-diff-canvas" />;
}
