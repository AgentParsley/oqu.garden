// Pure 2D geometry. No rendering, no style.
//
// World space: x points down-right on screen, y points down-left, z points at
// the viewer. The grid is square in world space, so architecture is written
// with ordinary axis-aligned coordinates and appears rotated by 45 degrees.
//
// Screen space (unscaled) is sx = x - y, sy = x + y. Organic shapes (clouds,
// grass) follow the integer lattice of *screen* space, which gives them
// horizontal, vertical and diagonal edges.

export const toScreen = ([x, y]) => [x - y, x + y];
export const toWorld = ([sx, sy]) => [(sx + sy) / 2, (sy - sx) / 2];

export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Axis-aligned square (a diamond on screen) centred on `at`. */
export const square = ([x, y], width) =>
  rect(x - width / 2, y - width / 2, x + width / 2, y + width / 2);

export const translate = (points, [dx, dy]) => points.map(([x, y]) => [x + dx, y + dy]);

export function area(points) {
  let sum = 0;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    sum += x * ny - nx * y;
  });
  return sum / 2;
}

/** Same polygon, always wound the same way. */
export const wound = points => (area(points) < 0 ? [...points].reverse() : points);

/** Shrinks a closed polygon by `distance`, keeping edges parallel (negative grows it). */
export function inset(points, distance) {
  points = wound(points);
  const n = points.length;
  const normal = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
    return [-dy / length, dx / length];
  };
  return points.map((p, i) => {
    const a = normal(points[(i - 1 + n) % n], p), b = normal(p, points[(i + 1) % n]);
    const k = distance / (1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  });
}

/** A frame: triangles between a closed polygon and its inset. */
export function frame(points, width) {
  const a = wound(points), b = inset(a, width);
  return a.flatMap((p, i) => {
    const j = (i + 1) % a.length;
    return [p, a[j], b[j], p, b[j], b[i]];
  });
}

/** A closed line of constant width, centred on the polygon's edge. */
export const stroke = (points, width) => frame(inset(points, -width / 2), width);

/** Ear clipping for simple polygons without holes. */
export function triangulate(points) {
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const rest = [...wound(points)];
  const triangles = [];
  while (rest.length > 3) {
    const n = rest.length;
    const ear = rest.findIndex((b, i) => {
      const a = rest[(i - 1 + n) % n], c = rest[(i + 1) % n];
      if (cross(a, b, c) <= 0) return false;
      return !rest.some(p => p !== a && p !== b && p !== c &&
        cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0);
    });
    if (ear < 0) { // Collinear leftovers, or a self-intersecting outline.
      const flat = rest.findIndex((b, i) =>
        Math.abs(cross(rest[(i - 1 + n) % n], b, rest[(i + 1) % n])) < 1e-9);
      if (flat < 0) throw new Error(`Outline crosses itself near ${rest[0]}`);
      rest.splice(flat, 1);
      continue;
    }
    triangles.push(rest[(ear - 1 + n) % n], rest[ear], rest[(ear + 1) % n]);
    rest.splice(ear, 1);
  }
  return [...triangles, ...rest];
}

export function contains(points, [x, y]) {
  let inside = false;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
  });
  return inside;
}

/** Whether an outline fits inside a polygon, including along its edges. */
export function containsOutline(polygon, outline) {
  if (!outline.every(point => contains(polygon, point))) return false;
  const side = ([ax, ay], [bx, by], [x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  const boundary = edges(polygon);
  // Corners alone are not enough: an edge can cross a notch in a concave polygon.
  return edges(outline).every(([a, b]) => !boundary.some(([p, q]) =>
    side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0));
}

/** Distance from a point to the closest edge of a polygon. */
export const distance = ([x, y], polygon) => Math.min(...edges(polygon).map(([a, b]) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy);
  const near = Math.min(Math.max(t, 0), 1);
  return Math.hypot(a[0] + dx * near - x, a[1] + dy * near - y);
}));

/** Whether two convex polygons share any area. Touching does not count. */
export function overlap(a, b) {
  return [...edges(a), ...edges(b)].every(([p, q]) => {
    const across = ([x, y]) => (x - p[0]) * (q[1] - p[1]) - (y - p[1]) * (q[0] - p[0]);
    const da = a.map(across), db = b.map(across);
    return Math.max(...da) > Math.min(...db) + 1e-6 && Math.max(...db) > Math.min(...da) + 1e-6;
  });
}

export const edges = points => points.map((p, i) => [p, points[(i + 1) % points.length]]);

/**
 * Fills a set of screen-lattice points: full squares where four neighbours are
 * in, corner triangles where three are. `inside(sx, sy)` is asked for integers.
 */
export function fillLattice(inside, [x0, y0, x1, y1]) {
  const triangles = [];
  const push = (...points) => triangles.push(...points.map(toWorld));
  for (let y = y0; y < y1; y++) {
    let run = null; // Merge horizontal runs of full squares.
    for (let x = x0; x <= x1; x++) {
      const corners = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
      const filled = x < x1 ? corners.filter(p => inside(...p)) : [];
      if (filled.length === 4) { run ??= x; continue; }
      if (run !== null) {
        push([run, y], [x, y], [x, y + 1], [run, y], [x, y + 1], [run, y + 1]);
        run = null;
      }
      if (filled.length === 3) push(...filled);
    }
  }
  return triangles;
}
