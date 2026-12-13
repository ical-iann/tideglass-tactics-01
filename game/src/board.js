// Board geometry: terrain lookup, movement ranges, paths, line of sight.
import { COLS, ROWS, TERRAIN } from './data.js';

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(map, x, y) {
  if (!inBoard(x, y)) return TERRAIN.R;
  return TERRAIN[map[y][x]] || TERRAIN['.'];
}

export function unitAt(units, x, y) {
  return units.find((u) => !u.dead && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Allies can be passed through, foes block.
export function movementRange(map, units, unit) {
  const budget = unit.rooted > 0 || unit.stunned > 0 ? 0 : unit.move;
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, c: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.c - b.c);
    const cur = queue.shift();
    if (cur.c > cost.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const t = terrainAt(map, nx, ny);
      if (!t.pass) continue;
      const occ = unitAt(units, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const nc = cur.c + t.cost;
      if (nc > budget) continue;
      if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nc);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, c: nc });
      }
    }
  }
  // Tiles occupied by anyone are not legal stops.
  for (const u of units) {
    if (!u.dead && u !== unit) cost.delete(key(u.x, u.y));
  }
  return { cost, prev };
}

export function pathTo(range, unit, x, y) {
  const path = [];
  let k = key(x, y);
  if (!range.cost.has(k)) return path;
  while (k && k !== key(unit.x, unit.y)) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = range.prev.get(k);
  }
  return path;
}

// Attack reach: Manhattan ring, +1 range standing on a Glass Hill.
export function effectiveRange(map, unit) {
  const onHill = map[unit.y][unit.x] === 'H';
  return unit.range + (onHill && unit.range > 1 ? 1 : 0);
}

export function tilesInRange(unit, range) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= 1 && d <= range) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Rocks and reedwood break line of sight for ranged attacks.
export function hasLineOfSight(map, a, b) {
  if (dist(a, b) <= 1) return true;
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2;
  for (let i = 1; i < steps; i++) {
    const x = Math.round(a.x + ((b.x - a.x) * i) / steps);
    const y = Math.round(a.y + ((b.y - a.y) * i) / steps);
    if (x === b.x && y === b.y) continue;
    const ch = map[y] && map[y][x];
    if (ch === 'R') return false;
  }
  return true;
}

export function coverOf(map, unit) {
  return terrainAt(map, unit.x, unit.y).cover;
}

export function isFlanked(units, attacker, defender) {
  return units.some((u) =>
    !u.dead && u.side === attacker.side && u !== attacker &&
    Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1);
}
