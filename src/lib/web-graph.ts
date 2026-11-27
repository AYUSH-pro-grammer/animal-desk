/**
 * A small force-directed layout, deliberately outside React.
 *
 * The simulation mutates a few hundred objects sixty times a second, which is
 * exactly what React's compiler is built to object to — and it is right to,
 * for anything it can see. Keeping the physics in a plain class means the
 * component only ever calls methods, and nothing React renders is mutated.
 *
 * Repulsion runs through a spatial hash rather than every pair, so 635 nodes
 * stay near-linear instead of 400,000 comparisons a tick. Springs pull linked
 * animals together, a weak centre pull stops the graph drifting off screen,
 * and a cooling factor brings it to rest.
 */

export type GraphAnimal = {
  slug: string;
  commonName: string;
  scientificName: string;
  accentColor: string | null;
  primaryType: string;
  dexNumber: number;
  photoUrl: string | null;
  eatsCount: number;
  eatenByCount: number;
};

export type GraphEdge = {
  id: string;
  predatorSlug: string;
  preySlug: string;
  sourceCount: number;
};

export type GraphNode = GraphAnimal & {
  x: number;
  y: number;
  vx: number;
  vy: number;
  degree: number;
  r: number;
};

export type GraphLink = { a: GraphNode; b: GraphNode; weight: number };

const CELL = 90;
const REPULSION = 520;
const LINK_DISTANCE = 64;
const LINK_STRENGTH = 0.03;
const CENTRE_PULL = 0.0014;
const DAMPING = 0.82;
const ALPHA_DECAY = 0.978;
const ALPHA_MIN = 0.02;

export class ForceGraph {
  readonly nodes: GraphNode[] = [];
  readonly links: GraphLink[] = [];
  readonly bySlug = new Map<string, GraphNode>();
  readonly neighbours = new Map<string, Set<string>>();

  private alpha = 1;
  /** the node currently held by the pointer, which the simulation must not move */
  pinned: GraphNode | null = null;

  constructor(animals: GraphAnimal[], edges: GraphEdge[]) {
    animals.forEach((a, i) => {
      // a phyllotaxis spiral spreads the starting positions, which keeps the
      // spatial hash useful from the very first tick
      const angle = i * 2.399963;
      const radius = 16 * Math.sqrt(i);
      const node: GraphNode = {
        ...a,
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
        degree: 0,
        r: 4,
      };
      this.bySlug.set(a.slug, node);
      this.nodes.push(node);
    });

    for (const e of edges) {
      const a = this.bySlug.get(e.predatorSlug);
      const b = this.bySlug.get(e.preySlug);
      if (!a || !b || a === b) continue;
      a.degree++;
      b.degree++;
      this.links.push({ a, b, weight: e.sourceCount });
      this.link(a.slug, b.slug);
      this.link(b.slug, a.slug);
    }

    for (const n of this.nodes) n.r = 3.5 + Math.sqrt(n.degree) * 1.5;
  }

  private link(from: string, to: string) {
    const set = this.neighbours.get(from);
    if (set) set.add(to);
    else this.neighbours.set(from, new Set([to]));
  }

  get settled() {
    return this.alpha <= ALPHA_MIN;
  }

  /** Re-heat, so dragging a node makes its neighbours follow. */
  reheat(to = 0.22) {
    this.alpha = Math.max(this.alpha, to);
  }

  /** One step. Returns false once the layout has come to rest. */
  tick(): boolean {
    const a = this.alpha;
    if (a <= ALPHA_MIN) return false;

    const grid = new Map<string, GraphNode[]>();
    for (const n of this.nodes) {
      const key = `${Math.floor(n.x / CELL)},${Math.floor(n.y / CELL)}`;
      const cell = grid.get(key);
      if (cell) cell.push(n);
      else grid.set(key, [n]);
    }

    const reach = CELL * CELL * 2.25;
    for (const n of this.nodes) {
      const cx = Math.floor(n.x / CELL);
      const cy = Math.floor(n.y / CELL);
      for (let gx = cx - 1; gx <= cx + 1; gx++) {
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
          const cell = grid.get(`${gx},${gy}`);
          if (!cell) continue;
          for (const o of cell) {
            if (o === n) continue;
            let dx = n.x - o.x;
            let dy = n.y - o.y;
            let d2 = dx * dx + dy * dy;
            if (d2 === 0) {
              dx = (Math.random() - 0.5) * 0.1;
              dy = (Math.random() - 0.5) * 0.1;
              d2 = dx * dx + dy * dy;
            }
            if (d2 > reach) continue;
            // a hub pushes harder, so the busy centre spreads instead of knotting
            const force = (REPULSION * a * (1 + Math.min(o.degree, 60) / 30)) / d2;
            n.vx += dx * force;
            n.vy += dy * force;
          }
        }
      }
    }

    for (const l of this.links) {
      const dx = l.b.x - l.a.x;
      const dy = l.b.y - l.a.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const push = ((d - LINK_DISTANCE) / d) * LINK_STRENGTH * a;
      l.a.vx += dx * push;
      l.a.vy += dy * push;
      l.b.vx -= dx * push;
      l.b.vy -= dy * push;
    }

    for (const n of this.nodes) {
      n.vx -= n.x * CENTRE_PULL * a;
      n.vy -= n.y * CENTRE_PULL * a;
      n.vx *= DAMPING;
      n.vy *= DAMPING;
      if (n !== this.pinned) {
        n.x += n.vx;
        n.y += n.vy;
      }
    }

    this.alpha = a * ALPHA_DECAY;
    return true;
  }

  /** Run to rest without animating, for readers who asked for reduced motion. */
  settle(maxTicks = 400) {
    for (let i = 0; i < maxTicks && this.tick(); i++);
  }

  bounds() {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of this.nodes) {
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    }
    return { minX, maxX, minY, maxY };
  }

  /** Nearest node to a point in world space, or null. */
  nodeAt(x: number, y: number, reach: number) {
    let best: GraphNode | null = null;
    let bestD = Infinity;
    for (const n of this.nodes) {
      const dx = n.x - x;
      const dy = n.y - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < Math.max(n.r + 2, reach) && d < bestD) {
        best = n;
        bestD = d;
      }
    }
    return best;
  }

  move(node: GraphNode, dx: number, dy: number) {
    node.x += dx;
    node.y += dy;
  }
}
