"use client";

import { useState } from "react";
import { ModelViewer } from "./model-viewer";

/**
 * WebGL is only started when the reader asks for it, so a profile stays
 * readable (and cheap) on a phone or a machine without a working GPU.
 */
export function ModelLauncher({
  url,
  scale,
  archetype,
  accent,
  caption,
  hasModel,
  posterSrc,
  posterAlt,
}: {
  url: string | null;
  scale: number;
  archetype: string;
  accent: string;
  caption: string;
  hasModel: boolean;
  posterSrc: string;
  posterAlt: string;
}) {
  const [open, setOpen] = useState(false);
  const [supported] = useState(() => {
    if (typeof document === "undefined") return true;
    try {
      const canvas = document.createElement("canvas");
      return Boolean(
        canvas.getContext("webgl2") ?? canvas.getContext("webgl"),
      );
    } catch {
      return false;
    }
  });

  if (!supported) {
    return (
      <div className="preview flex-col gap-2 p-8 text-center">
        <p className="text-base font-semibold text-ink">3D is not available in this browser.</p>
        <p className="text-sm text-muted">
          WebGL is switched off or unsupported, so the photo above is the full entry.
        </p>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="preview relative aspect-[16/10]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={posterSrc} alt={posterAlt} className="h-full w-full object-contain opacity-35" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
          <p className="text-base font-semibold text-ink">
            {hasModel ? "A 3D model is available" : "No model submitted yet"}
          </p>
          <p className="max-w-sm text-sm text-muted">
            {hasModel
              ? "Opens an interactive viewer you can rotate and zoom."
              : "Opens a simple illustration of the body shape, not a scan of a real animal."}
          </p>
          <button type="button" className="btn btn-primary btn-sm mt-1" onClick={() => setOpen(true)}>
            View 3D
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative aspect-[16/10]">
      <ModelViewer url={url} scale={scale} archetype={archetype} accent={accent} caption={caption} />
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="absolute right-3 top-3 z-10 rounded-md border border-line bg-surface/90 px-2.5 py-1 text-xs font-semibold text-body backdrop-blur hover:text-ink"
      >
        Close 3D
      </button>
    </div>
  );
}
