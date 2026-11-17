"use client";

import dynamic from "next/dynamic";
import type { ViewerProps } from "./three/viewer-canvas";

const ViewerCanvas = dynamic(() => import("./three/viewer-canvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-player">
      <div className="text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand" />
        <p className="label mt-3">Starting WebGL</p>
      </div>
    </div>
  ),
});

export function ModelViewer(props: ViewerProps) {
  return <ViewerCanvas {...props} />;
}
