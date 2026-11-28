"use client";

import { useCallback, useState } from "react";

/**
 * Shows the credited photograph, falling back once to the generated
 * illustration when the file cannot be loaded.
 *
 * The image is server-rendered, so a broken file often fails *before* React
 * hydrates and the onError handler would never run. The ref callback re-checks
 * the element once it is attached, which catches that case too.
 */
export function SpeciesPhoto({
  src,
  fallbackSrc,
  alt,
  className = "",
  isPhoto,
}: {
  src: string;
  fallbackSrc: string;
  alt: string;
  className?: string;
  isPhoto: boolean;
}) {
  const [failed, setFailed] = useState(false);

  const attach = useCallback((node: HTMLImageElement | null) => {
    // naturalWidth stays 0 for an image the browser could not decode
    if (node && node.complete && node.naturalWidth === 0) setFailed(true);
  }, []);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={attach}
      src={failed ? fallbackSrc : src}
      alt={failed && isPhoto ? `${alt.replace(/^Photograph of /, "Illustration of ")}` : alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
