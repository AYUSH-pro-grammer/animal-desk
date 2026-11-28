"use client";

import { Suspense, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, ContactShadows, Grid, OrbitControls, useGLTF } from "@react-three/drei";
import { ProceduralCreature } from "./creature";

function GltfModel({ url, scale, wireframe }: { url: string; scale: number; wireframe: boolean }) {
  const { scene } = useGLTF(url);
  scene.traverse((o) => {
    const mesh = o as unknown as { isMesh?: boolean; material?: { wireframe?: boolean }; castShadow?: boolean };
    if (mesh.isMesh) {
      mesh.castShadow = true;
      if (mesh.material && "wireframe" in mesh.material) mesh.material.wireframe = wireframe;
    }
  });
  return (
    <Bounds fit clip observe margin={1.55}>
      <primitive object={scene} scale={scale} />
    </Bounds>
  );
}

export type ViewerProps = {
  url?: string | null;
  scale?: number;
  archetype: string;
  accent: string;
  /** shown over the canvas, bottom-left */
  caption?: string;
};

export default function ViewerCanvas({ url, scale = 1, archetype, accent, caption }: ViewerProps) {
  const [wireframe, setWireframe] = useState(false);
  const [spin, setSpin] = useState(true);
  const [failed, setFailed] = useState(false);
  // the canvas must not swallow page scroll until the reader asks it to
  const [engaged, setEngaged] = useState(false);
  const showGltf = Boolean(url) && !failed;

  return (
    <div
      className="relative h-full w-full"
      onPointerDown={() => setEngaged(true)}
      onMouseLeave={() => setEngaged(false)}
    >
      <Canvas
        shadows
        dpr={[1, 1.8]}
        camera={{ position: [3.6, 2.2, 4.4], fov: 42 }}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        onCreated={({ gl }) => gl.setClearColor("#f0f4f8")}
      >
        <hemisphereLight args={["#ffffff", "#c9d3e0", 1.15]} />
        <directionalLight position={[4, 7, 4]} intensity={2.4} castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-5, 3, -4]} intensity={0.9} color="#dbe7f5" />
        <pointLight position={[0, 1.5, 5]} intensity={7} color={accent} distance={14} decay={2} />

        <Suspense fallback={null}>
          {showGltf ? (
            <ErrorCatcher onError={() => setFailed(true)}>
              <GltfModel url={url!} scale={scale} wireframe={wireframe} />
            </ErrorCatcher>
          ) : (
            <ProceduralCreature archetype={archetype} color={accent} spin={spin} />
          )}
        </Suspense>

        <ContactShadows position={[0, -0.92, 0]} opacity={0.3} scale={14} blur={2.8} far={5} />
        <Grid
          position={[0, -0.93, 0]}
          args={[20, 20]}
          cellSize={0.5}
          cellColor="#dbe2ec"
          sectionSize={2.5}
          sectionColor="#c3ccda"
          fadeDistance={18}
          fadeStrength={1.4}
          infiniteGrid
        />
        <OrbitControls
          makeDefault
          enableZoom={engaged}
          autoRotate={spin && showGltf}
          autoRotateSpeed={0.9}
          enableDamping
          dampingFactor={0.08}
          minDistance={1.6}
          maxDistance={14}
          maxPolarAngle={Math.PI / 1.9}
        />
      </Canvas>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3">
        <div className="pointer-events-auto">
          {caption && (
            <p className="rounded-md border border-line bg-surface/90 px-2.5 py-1 text-xs text-body backdrop-blur">
              {caption}
            </p>
          )}
        </div>
        <div className="pointer-events-auto flex gap-1.5">
          <ToggleButton on={spin} onClick={() => setSpin((v) => !v)} label="Rotate" />
          {showGltf && <ToggleButton on={wireframe} onClick={() => setWireframe((v) => !v)} label="Wireframe" />}
        </div>
      </div>

      {!engaged && (
        <p className="pointer-events-none absolute right-3 top-3 hidden sm:block rounded-md border border-line bg-surface/90 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-muted backdrop-blur">
          CLICK TO ORBIT &amp; ZOOM
        </p>
      )}

      {!showGltf && (
        <p className="pointer-events-none absolute left-3 top-3 rounded-md border border-brand bg-surface/90 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-brand-dark backdrop-blur">
          {failed ? "MODEL FAILED TO LOAD — SHOWING STAND-IN" : "PROCEDURAL STAND-IN · NO MODEL SUBMITTED YET"}
        </p>
      )}
    </div>
  );
}

function ToggleButton({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-md border px-2.5 py-1 text-xs font-semibold backdrop-blur transition-colors ${
        on
          ? "border-brand bg-brand-light text-brand"
          : "border-line bg-surface/90 text-muted hover:text-ink"
      }`}
    >
      {label}
    </button>
  );
}

import { Component, type ReactNode } from "react";
class ErrorCatcher extends Component<{ children: ReactNode; onError: () => void }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}
