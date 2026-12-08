// What the user sees is what's hit: the links whose drawn path crosses a dragged node's box (flow coordinates), the
// one passing nearest its center first. The paths are the `d` of the drawn links — a gesture helper, not a rule of
// the toast (decided 02.12: geometry over drawn paths lives in presentation).

// the drawn links as xyflow wrote them into the dom: an id and the path's `d`
export const drawnLinks = (): { id: string; d: string }[] =>
  [...document.querySelectorAll<SVGGElement>(".svelte-flow__edge")].flatMap((link) => {
    const d = link.querySelector(".svelte-flow__edge-path")?.getAttribute("d");
    const id = link.dataset.id;
    return d && id ? [{ id, d }] : [];
  });

type Point = { x: number; y: number };
export type Rect = Point & { width: number; height: number };

// a link's drawn path as xyflow's getBezierPath writes it: «M sx,sy C c1x,c1y c2x,c2y tx,ty»
const parseBezier = (d: string): Point[] | null => {
  const numbers = d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi)?.map(Number);
  if (!d.trimStart().startsWith("M") || !d.includes("C") || numbers?.length !== 8) return null;
  return [0, 2, 4, 6].map((i) => ({ x: numbers[i]!, y: numbers[i + 1]! }));
};

const BEZIER_SAMPLES = 64;

export const linksUnder = (rect: Rect, paths: readonly { id: string; d: string }[]): string[] => {
  const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  const hits: { id: string; distance: number }[] = [];
  for (const { id, d } of paths) {
    const curve = parseBezier(d);
    if (!curve) continue;
    const [p0, p1, p2, p3] = curve as [Point, Point, Point, Point];
    let distance = Infinity;
    for (let i = 0; i <= BEZIER_SAMPLES; i++) {
      const t = i / BEZIER_SAMPLES;
      const u = 1 - t;
      const [a, b, c, e] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      const x = a * p0.x + b * p1.x + c * p2.x + e * p3.x;
      const y = a * p0.y + b * p1.y + c * p2.y + e * p3.y;
      if (x < rect.x || x > rect.x + rect.width || y < rect.y || y > rect.y + rect.height) continue;
      distance = Math.min(distance, Math.hypot(x - center.x, y - center.y));
    }
    if (distance < Infinity) hits.push({ id, distance });
  }
  return hits.toSorted((a, b) => a.distance - b.distance).map(({ id }) => id);
};
