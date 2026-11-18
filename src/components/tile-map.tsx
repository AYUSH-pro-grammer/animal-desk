"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

/**
 * A small slippy map, written here rather than pulled in as a dependency.
 *
 * Web Mercator, drag to pan, buttons to zoom, and any number of raster
 * overlays drawn on top of the base layer. The browser fetches tiles straight
 * from the provider, so no map traffic passes through this server.
 */

const TILE = 256;

export type Overlay = { url: (z: number, x: number, y: number) => string; opacity?: number };

export type MapMarker = {
  id: string;
  lat: number;
  lon: number;
  label: string;
  sublabel?: string;
  color: string;
  href?: string;
};

export type TileMapProps = {
  center: { lat: number; lon: number };
  zoom: number;
  minZoom?: number;
  maxZoom?: number;
  overlays?: Overlay[];
  markers?: MapMarker[];
  height?: string;
  /** announced to screen readers in place of the visual map */
  description: string;
};

const lonToX = (lon: number, z: number) => ((lon + 180) / 360) * Math.pow(2, z);
const latToY = (lat: number, z: number) => {
  const r = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * Math.pow(2, z);
};

export function TileMap({
  center,
  zoom: initialZoom,
  minZoom = 1,
  maxZoom = 12,
  overlays = [],
  markers = [],
  height = "26rem",
  description,
}: TileMapProps) {
  const frame = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 800, h: 420 });
  const [zoom, setZoom] = useState(initialZoom);
  const [view, setView] = useState(center);
  const drag = useRef<{ x: number; y: number; lat: number; lon: number } | null>(null);
  const [active, setActive] = useState<string | null>(null);

  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return;
    const measure = () => setSize({ w: node.clientWidth, h: node.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  const scale = Math.pow(2, zoom);
  const centerX = lonToX(view.lon, zoom) * TILE;
  const centerY = latToY(view.lat, zoom) * TILE;

  const project = useCallback(
    (lat: number, lon: number) => ({
      x: lonToX(lon, zoom) * TILE - centerX + size.w / 2,
      y: latToY(lat, zoom) * TILE - centerY + size.h / 2,
    }),
    [zoom, centerX, centerY, size.w, size.h],
  );

  // which tiles cover the viewport right now
  const x0 = Math.floor((centerX - size.w / 2) / TILE);
  const x1 = Math.floor((centerX + size.w / 2) / TILE);
  const y0 = Math.max(0, Math.floor((centerY - size.h / 2) / TILE));
  const y1 = Math.min(scale - 1, Math.floor((centerY + size.h / 2) / TILE));

  const tiles: { key: string; x: number; y: number; wrapped: number; left: number; top: number }[] = [];
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const wrapped = ((x % scale) + scale) % scale;
      tiles.push({
        key: `${x}:${y}`,
        x,
        y,
        wrapped,
        left: x * TILE - centerX + size.w / 2,
        top: y * TILE - centerY + size.h / 2,
      });
    }
  }

  function onPointerDown(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, lat: view.lat, lon: view.lon };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const startX = lonToX(d.lon, zoom) * TILE;
    const startY = latToY(d.lat, zoom) * TILE;
    const nx = startX - dx;
    const ny = startY - dy;
    const lon = (nx / (TILE * scale)) * 360 - 180;
    const n = Math.PI - (2 * Math.PI * ny) / (TILE * scale);
    const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    setView({ lat: Math.max(-85, Math.min(85, lat)), lon: ((lon + 540) % 360) - 180 });
  }
  function endDrag() {
    drag.current = null;
  }

  const step = (delta: number) => setZoom((z) => Math.max(minZoom, Math.min(maxZoom, z + delta)));

  return (
    <div className="relative overflow-hidden rounded-lg border border-line bg-player" style={{ height }}>
      <div
        ref={frame}
        className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        role="img"
        aria-label={description}
      >
        {tiles.map((t) => (
          <div key={t.key} className="absolute" style={{ left: t.left, top: t.top, width: TILE, height: TILE }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://tile.openstreetmap.org/${zoom}/${t.wrapped}/${t.y}.png`}
              alt=""
              width={TILE}
              height={TILE}
              loading="lazy"
              draggable={false}
              className="block select-none"
            />
            {overlays.map((o, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={o.url(zoom, t.wrapped, t.y)}
                alt=""
                width={TILE}
                height={TILE}
                loading="lazy"
                draggable={false}
                className="absolute inset-0 block select-none"
                style={{ opacity: o.opacity ?? 0.85 }}
              />
            ))}
          </div>
        ))}

        {markers.map((m) => {
          const p = project(m.lat, m.lon);
          if (p.x < -40 || p.y < -40 || p.x > size.w + 40 || p.y > size.h + 40) return null;
          const on = active === m.id;
          const dot = (
            <span
              className="block rounded-full border-2 border-white shadow-card transition-transform"
              style={{
                width: on ? 16 : 11,
                height: on ? 16 : 11,
                backgroundColor: m.color,
              }}
            />
          );
          return (
            <div
              key={m.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: p.x, top: p.y, zIndex: on ? 20 : 10 }}
              onMouseEnter={() => setActive(m.id)}
              onMouseLeave={() => setActive(null)}
            >
              {m.href ? (
                <a href={m.href} aria-label={m.label} onFocus={() => setActive(m.id)} onBlur={() => setActive(null)}>
                  {dot}
                </a>
              ) : (
                dot
              )}
              {on && (
                <div className="pointer-events-none absolute left-1/2 top-full z-30 mt-1.5 w-max max-w-[14rem] -translate-x-1/2 rounded-md border border-line bg-surface px-2.5 py-1.5 shadow-hover">
                  <p className="text-sm font-semibold text-ink">{m.label}</p>
                  {m.sublabel && <p className="text-xs italic text-muted">{m.sublabel}</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="absolute right-3 top-3 z-30 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => step(1)}
          disabled={zoom >= maxZoom}
          aria-label="Zoom in"
          className="h-8 w-8 rounded-md border border-line bg-surface/95 text-md font-bold text-ink backdrop-blur disabled:opacity-40"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={zoom <= minZoom}
          aria-label="Zoom out"
          className="h-8 w-8 rounded-md border border-line bg-surface/95 text-md font-bold text-ink backdrop-blur disabled:opacity-40"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            setView(center);
            setZoom(initialZoom);
          }}
          aria-label="Reset the view"
          className="h-8 w-8 rounded-md border border-line bg-surface/95 text-xs font-bold text-ink backdrop-blur"
        >
          ⟲
        </button>
      </div>

      <p className="absolute bottom-0 right-0 z-30 rounded-tl-md bg-surface/85 px-1.5 py-0.5 text-[10px] text-muted backdrop-blur">
        ©{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer noopener"
          className="underline"
        >
          OpenStreetMap
        </a>{" "}
        contributors
      </p>
    </div>
  );
}
