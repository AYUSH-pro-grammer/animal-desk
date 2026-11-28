"use client";

import { useCallback, useState } from "react";

/**
 * Shows the credited photograph, falling back once to the generated
 * illustration when the file cannot be loaded.
 *
 * The image is server-rendered, so a broken file often fails *before* React
 * hydrates and the onError handler would never run. The ref callback re-checks
 * the element once it is attached, which catches that case too.
 *
 * `fit="cover"` fills the frame instead of letterboxing it. Photographs come
 * back from Wikimedia and iNaturalist at every shape there is, and contained
 * in a square box most of them sat in a slab of empty background. The
 * generated plates are drawn to fit their own frame, so they always stay
 * contained — cropping an illustration would cut its own border off.
 */
export function SpeciesPhoto({
  src,
  fallbackSrc,
  alt,
  className = "",
  isPhoto,
  fit = "contain",
}: {
  src: string;
  fallbackSrc: string;
  alt: string;
  className?: string;
  isPhoto: boolean;
  fit?: "cover" | "contain";
}) {
  const [failed, setFailed] = useState(false);

  const attach = useCallback((node: HTMLImageElement | null) => {
    // naturalWidth stays 0 for an image the browser could not decode
    if (node && node.complete && node.naturalWidth === 0) setFailed(true);
  }, []);

  const showingPhoto = isPhoto && !failed;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={attach}
      src={failed ? fallbackSrc : src}
      alt={failed && isPhoto ? `${alt.replace(/^Photograph of /, "Illustration of ")}` : alt}
      className={`${showingPhoto && fit === "cover" ? "object-cover" : "object-contain"} ${className}`}
      onError={() => setFailed(true)}
    />
  );
}
