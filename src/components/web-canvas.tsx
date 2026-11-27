"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TYPE_COLOR } from "@/lib/constants";
import {
  ForceGraph,
  type GraphAnimal,
  type GraphEdge,
  type GraphNode,
} from "@/lib/web-graph";

/**
 * The catalogue food web, as a graph you can explore.
 *
 * The previous version stacked animals into trophic tiers. That works for a
 * dozen animals; with 635 the longest-path tier count ran to 93 — food webs
 * contain cycles, so "how far up the chain" stops meaning anything — and the
 * picture became a column of noise.
 *
 * Canvas rather than SVG because 3,600 edges as DOM nodes makes hover
 * unusable, and a force layout because clusters form on their own: the North
 * American mammals end up beside each other without anyone classifying them.
 * The physics itself lives in `@/lib/web-graph`, outside React.
 */

export type { GraphAnimal, GraphEdge };

const MIN_SCALE = 0.15;
const MAX_SCALE = 6;

function colourOf(n: { accentColor: string | null; primaryType: string }) {
  return n.accentColor ?? TYPE_COLOR[n.primaryType] ?? "#5c6070";
}

type HoverCard = {
  slug: string;
  commonName: string;
  scientificName: string;
  photoUrl: string | null;
  colour: string;
  eatsCount: number;
  eatenByCount: number;
  sx: number;
  sy: number;
};

export function WebCanvas({
  animals,
  edges,
}: {
  animals: GraphAnimal[];
  edges: GraphEdge[];
}) {
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [hover, setHover] = useState<HoverCard | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [query, setQuery] = useState("");
  const [labels, setLabels] = useState(true);

  const graph = useRef<ForceGraph | null>(null);
  const cam = useRef({ x: 0, y: 0, scale: 1 });
  const hoverSlug = useRef<string | null>(null);
  const focusSlug = useRef<string | null>(null);
  const drag = useRef<{ node: GraphNode | null; lastX: number; lastY: number; moved: boolean } | null>(null);
  const size = useRef({ w: 800, h: 620, dpr: 1 });

  const toWorld = useCallback((sx: number, sy: number) => {
    const { w, h } = size.current;
    const c = cam.current;
    return { x: (sx - w / 2) / c.scale + c.x, y: (sy - h / 2) / c.scale + c.y };
  }, []);

  /** Frame every node, with a little breathing room. */
  const fit = useCallback(() => {
    const g = graph.current;
    if (!g || g.nodes.length === 0) return;
    const { minX, maxX, minY, maxY } = g.bounds();
    const { w, h } = size.current;
    const scale = Math.min(w / (maxX - minX + 120), h / (maxY - minY + 120));
    cam.current = {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      scale: Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale)),
    };
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const g = graph.current;
    if (!canvas || !ctx || !g) return;

    const { w, h, dpr } = size.current;
    const c = cam.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const sx = (x: number) => (x - c.x) * c.scale + w / 2;
    const sy = (y: number) => (y - c.y) * c.scale + h / 2;

    const active = hoverSlug.current ?? focusSlug.current;
    const near = active ? g.neighbours.get(active) : null;

    // everything not connected to the active node, in one faint pass
    ctx.strokeStyle = active ? "rgba(90,100,120,0.07)" : "rgba(90,100,120,0.16)";
    ctx.lineWidth = Math.max(0.35, 0.6 * c.scale);
    ctx.beginPath();
    for (const l of g.links) {
      if (active && (l.a.slug === active || l.b.slug === active)) continue;
      ctx.moveTo(sx(l.a.x), sy(l.a.y));
      ctx.lineTo(sx(l.b.x), sy(l.b.y));
    }
    ctx.stroke();

    if (active) {
      ctx.strokeStyle = "rgba(0,160,140,0.8)";
      ctx.lineWidth = Math.max(1.1, 1.4 * c.scale);
      ctx.beginPath();
      for (const l of g.links) {
        if (l.a.slug !== active && l.b.slug !== active) continue;
        ctx.moveTo(sx(l.a.x), sy(l.a.y));
        ctx.lineTo(sx(l.b.x), sy(l.b.y));
      }
      ctx.stroke();
    }

    for (const n of g.nodes) {
      const x = sx(n.x);
      const y = sy(n.y);
      if (x < -40 || y < -40 || x > w + 40 || y > h + 40) continue;
      const r = Math.max(1.6, n.r * c.scale);
      const lit = !active || n.slug === active || near?.has(n.slug);

      ctx.globalAlpha = lit ? 1 : 0.18;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = colourOf(n);
      ctx.fill();
      if (n.slug === active) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#00a08c";
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    if (labels) {
      ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      // naming everything smears into grey, so only the busiest get a label
      // until you zoom in far enough for them to have room
      const budget = c.scale > 2.4 ? g.nodes.length : c.scale > 1.4 ? 90 : c.scale > 0.7 ? 34 : 14;
      const named = labelSet(g, budget);
      for (const n of g.nodes) {
        if (n.slug !== active && !named.has(n.slug)) continue;
        const lit = !active || n.slug === active || near?.has(n.slug);
        if (!lit) continue;
        const x = sx(n.x);
        const y = sy(n.y);
        if (x < 0 || y < 0 || x > w || y > h) continue;
        const r = Math.max(1.6, n.r * c.scale);
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(255,255,255,0.92)";
        ctx.strokeText(n.commonName, x, y + r + 2);
        ctx.fillStyle = "#1a1a2e";
        ctx.fillText(n.commonName, x, y + r + 2);
      }
    }
  }, [labels]);

  /* ---- build, settle, paint ---- */
  useEffect(() => {
    const g = new ForceGraph(animals, edges);
    graph.current = g;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      g.settle();
      fit();
      draw();
      return;
    }

    let raf = 0;
    let fitted = false;
    const loop = () => {
      const moving = g.tick();
      if (!moving && !fitted) {
        fitted = true;
        fit();
      }
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [animals, edges, fit, draw]);

  /* ---- sizing ---- */
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      size.current = { w: rect.width, h: rect.height, dpr };
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      draw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [draw]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === wrapRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else wrapRef.current?.requestFullscreen?.();
  };

  const pick = useCallback(
    (px: number, py: number) => {
      const g = graph.current;
      if (!g) return null;
      const p = toWorld(px, py);
      return g.nodeAt(p.x, p.y, 10 / cam.current.scale);
    },
    [toWorld],
  );

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const node = pick(e.clientX - rect.left, e.clientY - rect.top);
    drag.current = { node, lastX: e.clientX, lastY: e.clientY, moved: false };
    if (node && graph.current) graph.current.pinned = node;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const d = drag.current;
    const g = graph.current;

    if (d && g) {
      const dx = e.clientX - d.lastX;
      const dy = e.clientY - d.lastY;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) d.moved = true;
      d.lastX = e.clientX;
      d.lastY = e.clientY;
      if (d.node) {
        // pulling a node re-heats the layout so its neighbours follow
        g.move(d.node, dx / cam.current.scale, dy / cam.current.scale);
        g.reheat();
      } else {
        cam.current.x -= dx / cam.current.scale;
        cam.current.y -= dy / cam.current.scale;
      }
      return;
    }

    const node = pick(px, py);
    hoverSlug.current = node?.slug ?? null;
    const { w, h } = size.current;
    setHover(
      node
        ? {
            slug: node.slug,
            commonName: node.commonName,
            scientificName: node.scientificName,
            photoUrl: node.photoUrl,
            colour: colourOf(node),
            eatsCount: node.eatsCount,
            eatenByCount: node.eatenByCount,
            // clamped here, where the canvas size is legitimately readable
            sx: Math.min(Math.max(px + 14, 8), Math.max(8, w - 232)),
            sy: Math.min(Math.max(py + 14, 8), Math.max(8, h - 214)),
          }
        : null,
    );
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    drag.current = null;
    if (graph.current) graph.current.pinned = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    // a press on a node that did not turn into a drag is a click through
    if (d?.node && !d.moved) router.push(`/food-web/${d.node.slug}`);
  };

  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const before = toWorld(px, py);
    cam.current.scale = Math.max(
      MIN_SCALE,
      Math.min(MAX_SCALE, cam.current.scale * (e.deltaY < 0 ? 1.12 : 1 / 1.12)),
    );
    const after = toWorld(px, py);
    // keep whatever sat under the cursor under the cursor
    cam.current.x += before.x - after.x;
    cam.current.y += before.y - after.y;
  };

  const zoomBy = (factor: number) => {
    cam.current.scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, cam.current.scale * factor));
  };

  const focus = (slug: string) => {
    const n = graph.current?.bySlug.get(slug);
    if (!n) return;
    focusSlug.current = slug;
    cam.current = { x: n.x, y: n.y, scale: Math.max(cam.current.scale, 2.2) };
  };

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return animals
      .filter(
        (a) =>
          a.commonName.toLowerCase().includes(q) ||
          a.scientificName.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [query, animals]);

  const types = useMemo(
    () => [...new Set(animals.map((a) => a.primaryType))].sort(),
    [animals],
  );

  if (animals.length === 0) {
    return (
      <div className="card p-10 text-center text-sm text-muted">
        No animal in the dex is recorded eating another one yet.
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className={`relative overflow-hidden border border-line bg-surface ${
        fullscreen ? "h-screen w-screen rounded-none" : "h-[620px] rounded-xl"
      }`}
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => {
          hoverSlug.current = null;
          setHover(null);
        }}
        onWheel={onWheel}
      />

      <div className="absolute left-3 top-3 w-60">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find an animal…"
          aria-label="Find an animal in the web"
          className="w-full rounded-lg border border-line bg-surface/95 px-3 py-2 text-sm text-ink shadow-card backdrop-blur placeholder:text-muted focus:border-brand focus:outline-none"
        />
        {matches.length > 0 && (
          <ul className="mt-1 overflow-hidden rounded-lg border border-line bg-surface shadow-hover">
            {matches.map((m) => (
              <li key={m.slug}>
                <button
                  type="button"
                  onClick={() => {
                    focus(m.slug);
                    setQuery("");
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-body hover:bg-subtle"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: colourOf(m) }}
                    aria-hidden
                  />
                  <span className="truncate">{m.commonName}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="absolute right-3 top-3 flex flex-col gap-1.5">
        <Ctl label="Zoom in" onClick={() => zoomBy(1.3)}>+</Ctl>
        <Ctl label="Zoom out" onClick={() => zoomBy(1 / 1.3)}>−</Ctl>
        <Ctl label="Fit to view" onClick={fit}>⤢</Ctl>
        <Ctl label={labels ? "Hide names" : "Show names"} onClick={() => setLabels((v) => !v)} active={labels}>
          Aa
        </Ctl>
        <Ctl label={fullscreen ? "Leave full screen" : "Full screen"} onClick={toggleFullscreen}>
          {fullscreen ? "✕" : "⛶"}
        </Ctl>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 flex max-w-[60%] flex-wrap gap-x-3 gap-y-1 rounded-lg border border-line bg-surface/90 px-3 py-2 text-xs backdrop-blur">
        {types.map((t) => (
          <span key={t} className="flex items-center gap-1.5 text-muted">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: TYPE_COLOR[t] ?? "#5c6070" }}
              aria-hidden
            />
            {t}
          </span>
        ))}
      </div>

      <p className="pointer-events-none absolute bottom-3 right-3 rounded-lg border border-line bg-surface/90 px-3 py-2 text-xs text-muted backdrop-blur">
        {animals.length} animals · {edges.length} links · drag to pan, scroll to zoom
      </p>

      {hover && (
        <div
          className="pointer-events-none absolute z-20 w-56 overflow-hidden rounded-xl border border-line bg-surface shadow-hover"
          style={{ left: hover.sx, top: hover.sy }}
        >
          <div className="aspect-[4/3] w-full" style={{ background: `${hover.colour}14` }}>
            {hover.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={hover.photoUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full items-center justify-center text-xs text-muted">
                No photograph
              </span>
            )}
          </div>
          <div className="p-2.5">
            <p className="truncate text-sm font-semibold text-ink">{hover.commonName}</p>
            <p className="truncate text-xs italic text-muted">{hover.scientificName}</p>
            <p className="mt-1 text-xs text-muted">
              eats {hover.eatsCount} here · {hover.eatenByCount} eat it
            </p>
            <p className="mt-1 text-xs font-semibold text-brand-dark">Click to open →</p>
          </div>
        </div>
      )}
    </div>
  );
}

/** The busiest `budget` animals, cached per graph so it is not re-sorted each frame. */
const labelCache = new WeakMap<ForceGraph, Map<number, Set<string>>>();
function labelSet(g: ForceGraph, budget: number) {
  let perGraph = labelCache.get(g);
  if (!perGraph) {
    perGraph = new Map();
    labelCache.set(g, perGraph);
  }
  const hit = perGraph.get(budget);
  if (hit) return hit;
  const set = new Set(
    [...g.nodes]
      .sort((a, b) => b.degree - a.degree)
      .slice(0, budget)
      .map((n) => n.slug),
  );
  perGraph.set(budget, set);
  return set;
}

function Ctl({
  children,
  label,
  onClick,
  active = false,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`grid h-8 w-8 place-items-center rounded-lg border text-sm font-semibold shadow-card backdrop-blur transition-colors ${
        active
          ? "border-transparent bg-brand-light text-brand-dark"
          : "border-line bg-surface/95 text-body hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
