/**
 * Draws the line art in public/art. Each picture comes from a formula, so it can be changed here and
 * drawn again: npm run art
 */
import { writeFileSync } from 'node:fs';

const forest = '#52745C';
const amber = '#D6A34A';
const ivory = '#F5F2EA';
const charcoal = '#202923';

type Point = [number, number];

const fixed = (n: number) => String(Math.round(n * 10) / 10);
const line = (points: Point[], close = false) =>
  `M${points.map(([x, y]) => `${fixed(x)} ${fixed(y)}`).join('L')}${close ? 'Z' : ''}`;

function save(name: string, width: number, height: number, body: string, extra = '') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"${extra}>${body}</svg>\n`;
  writeFileSync(new URL(`../public/art/${name}.svg`, import.meta.url), svg);
  console.log(`${name}.svg`, `${Math.round(svg.length / 1024)} KB`);
}

const strokes = (paths: string[], colour: string, width: number, opacity: number) =>
  `<path fill="none" stroke="${colour}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linejoin="round" d="${paths.join('')}"/>`;

/** Joins the short pieces that marching squares finds into long lines. */
function join(pieces: [Point, Point][]): Point[][] {
  const key = ([x, y]: Point) => `${Math.round(x * 20)},${Math.round(y * 20)}`;
  const ends = new Map<string, number[]>();
  pieces.forEach((piece, index) => {
    for (const end of piece) ends.set(key(end), [...(ends.get(key(end)) ?? []), index]);
  });
  const used = new Set<number>();
  const follow = (from: Point): Point[] => {
    const path: Point[] = [];
    let at = from;
    for (;;) {
      const next = (ends.get(key(at)) ?? []).find((index) => !used.has(index));
      const piece = next === undefined ? undefined : pieces[next];
      if (next === undefined || !piece) return path;
      used.add(next);
      at = key(piece[0]) === key(at) ? piece[1] : piece[0];
      path.push(at);
    }
  };
  return pieces.flatMap((piece, index) => {
    if (used.has(index)) return [];
    used.add(index);
    return [[...follow(piece[0]).reverse(), piece[0], piece[1], ...follow(piece[1])]];
  });
}

/** Lines of equal height over a made-up landscape, like a survey map. */
function contours() {
  const [width, height, cell] = [1600, 1200, 12];
  const hills: [number, number, number, number, number][] = [
    [1080, 430, 330, 250, 1],
    [1330, 760, 240, 300, 0.75],
    [640, 860, 380, 210, 0.7],
    [330, 260, 300, 240, 0.5],
    [860, 610, 130, 120, -0.35],
    [1500, 180, 200, 190, 0.45],
  ];
  const field = (x: number, y: number) =>
    hills.reduce(
      (sum, [cx, cy, rx, ry, lift]) =>
        sum + lift * Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2),
      0.05 * Math.sin(x / 95 + y / 160) + 0.04 * Math.sin(y / 70 - x / 210),
    );
  const [thin, thick]: [string[], string[]] = [[], []];
  for (let step = 0; step < 34; step += 1) {
    const level = -0.06 + step * 0.037;
    const pieces: [Point, Point][] = [];
    for (let x = 0; x < width; x += cell) {
      for (let y = 0; y < height; y += cell) {
        const corners: Point[] = [
          [x, y],
          [x + cell, y],
          [x + cell, y + cell],
          [x, y + cell],
        ];
        const crossings = corners.flatMap((a, index): Point[] => {
          const b = corners[(index + 1) % 4] ?? a;
          const [va, vb] = [field(...a) - level, field(...b) - level];
          if (va > 0 === vb > 0) return [];
          const t = va / (va - vb);
          return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]];
        });
        for (let i = 0; i + 1 < crossings.length; i += 2) {
          const [from, to] = [crossings[i], crossings[i + 1]];
          if (from && to) pieces.push([from, to]);
        }
      }
    }
    const lines = join(pieces).filter((path) => path.length > 8);
    (step % 5 === 0 ? thick : thin).push(...lines.map((path) => line(path)));
  }
  save(
    'contours',
    width,
    height,
    strokes(thin, forest, 0.9, 0.42) + strokes(thick, forest, 1.7, 0.6),
  );
}

/** One wavy ring turned many times, the way a banknote rosette is engraved. */
function rosette(name: string, colour: string, opacity: number) {
  const ring = (radius: number, swing: number, waves: number, turns: number) => {
    const paths: string[] = [];
    for (let turn = 0; turn < turns; turn += 1) {
      const points: Point[] = [];
      const count = Math.max(240, waves * 14);
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * 2 * Math.PI;
        const phase = (turn / turns) * 2 * Math.PI;
        const r = radius + swing * Math.sin(waves * angle + phase) * Math.cos(phase / 2);
        points.push([500 + r * Math.cos(angle), 500 + r * Math.sin(angle)]);
      }
      paths.push(line(points, true));
    }
    return paths;
  };
  const paths = [
    ...ring(452, 38, 24, 9),
    ...ring(372, 62, 12, 13),
    ...ring(262, 58, 9, 13),
    ...ring(160, 48, 6, 11),
    ...ring(82, 26, 5, 7),
  ];
  save(name, 1000, 1000, strokes(paths, colour, 0.8, opacity));
}

/** The strip of plaited lines along the edge of a security document. It repeats sideways. */
function band() {
  const paths = Array.from({ length: 10 }, (_, k) => {
    const points: Point[] = [];
    for (let x = 0; x <= 120; x += 3) {
      const a = (x / 120) * 2 * Math.PI;
      const phase = (k / 10) * 2 * Math.PI;
      points.push([x, 18 + 15 * Math.sin(a * 2 + phase) * Math.cos(a + phase / 2)]);
    }
    return line(points);
  });
  save('band', 120, 36, strokes(paths, forest, 0.7, 0.85));
}

/** Two sheets of the same ruled lines, one slightly turned: two versions of one rule. */
function moire() {
  const sheet = (turn: number) => {
    const paths: string[] = [];
    for (let r = 6; r < 292; r += 6) {
      const points: Point[] = [];
      for (let i = 0; i <= 64; i += 1) {
        const a = (i / 64) * 2 * Math.PI;
        points.push([300 + turn + r * Math.cos(a), 300 + turn / 3 + r * 0.92 * Math.sin(a)]);
      }
      paths.push(line(points));
    }
    return paths;
  };
  save('moire', 600, 600, strokes([...sheet(-11), ...sheet(11)], charcoal, 0.9, 0.3));
}

/** A net laid over moving ground, seen from a low angle. */
function mesh() {
  const at = (u: number, v: number): Point => {
    const depth = 1 / (0.42 + v * 1.5);
    const lift =
      78 * Math.sin(u * 5.2 + v * 3.1) +
      52 * Math.sin(u * 2.3 - v * 6.4) +
      30 * Math.cos(u * 9 + v);
    return [
      800 + (u - 0.5) * 2100 * (0.55 + depth * 0.55),
      150 + 560 * (1 - v) ** 1.35 - lift * depth * 0.6 + 60,
    ];
  };
  const paths: string[] = [];
  for (let i = 0; i <= 44; i += 1) {
    paths.push(line(Array.from({ length: 34 }, (_, k) => at(i / 44, k / 33))));
  }
  for (let i = 0; i <= 26; i += 1) {
    paths.push(line(Array.from({ length: 66 }, (_, k) => at(k / 65, i / 26))));
  }
  save('mesh', 1600, 800, strokes(paths, ivory, 0.8, 0.34));
}

/** The tooth of uncoated paper. */
function grain() {
  save(
    'grain',
    240,
    240,
    `<filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .13 0 0 0 0 .16 0 0 0 0 .14 0 0 0 .55 -.2"/></filter><rect width="240" height="240" filter="url(#g)" opacity=".12"/>`,
  );
}

contours();
rosette('rosette', amber, 0.55);
rosette('rosette-pale', ivory, 0.42);
band();
moire();
mesh();
grain();
