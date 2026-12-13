// Enemy brain: pick the move + attack that hurts most, preferring
// kills, low-HP targets, cover tiles and shrine/hill ground.
import { movementRange, effectiveRange, hasLineOfSight, coverOf, key, dist } from './board.js';

export function forecast(map, units, attacker, defender, bonus = 0) {
  const hillBonus = map[attacker.y][attacker.x] === 'H' ? 2 : 0;
  const raw = attacker.dmg + bonus + hillBonus;
  const reduced = Math.max(1, raw - defender.def - coverOf(map, defender));
  const flank = units.some((u) => !u.dead && u.side === attacker.side && u !== attacker &&
    Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1);
  const total = reduced + (flank ? 2 : 0);
  return {
    damage: total,
    kills: total >= defender.hp,
    cover: coverOf(map, defender),
    flank,
    hillBonus,
    counter: defender.range >= dist(attacker, defender) && !defender.dead
      ? Math.max(1, Math.floor(defender.dmg / 2) - attacker.def)
      : 0,
  };
}

function tileScore(map, unit, x, y) {
  const ch = map[y][x];
  let s = 0;
  if (ch === 'F') s += 6;
  if (ch === 'H') s += 7;
  if (ch === 'S') s += 8;
  if (ch === 'B') s += 1;
  return s;
}

// Returns { moveTo:{x,y}|null, target:unit|null, useAbility:bool }
export function planEnemyTurn(map, units, foe) {
  const heroes = units.filter((u) => !u.dead && u.side === 'hero');
  if (!heroes.length || foe.stunned > 0) return { moveTo: null, target: null };
  const range = movementRange(map, units, foe);
  const stops = [...range.cost.keys()].map((k) => {
    const [x, y] = k.split(',').map(Number);
    return { x, y };
  });
  let best = null;
  for (const stop of stops) {
    const ghost = { ...foe, x: stop.x, y: stop.y };
    const reach = effectiveRange(map, ghost);
    for (const hero of heroes) {
      const d = dist(ghost, hero);
      if (d < 1 || d > reach) continue;
      if (!hasLineOfSight(map, ghost, hero)) continue;
      const f = forecast(map, units, ghost, hero);
      let score = f.damage * 3 + tileScore(map, foe, stop.x, stop.y);
      if (f.kills) score += 120;
      score += (hero.maxHp - hero.hp) * 0.6; // focus the wounded
      if (hero.cls === 'mender') score += 10; // kill the healer first
      if (hero.cls === 'tidecaller') score += 6;
      score -= f.counter * 1.5;
      score -= (range.cost.get(key(stop.x, stop.y)) || 0) * 0.4;
      if (!best || score > best.score) {
        best = { score, moveTo: stop, target: hero, useAbility: f.kills || foe.hp < foe.maxHp * 0.4 };
      }
    }
  }
  if (best) {
    if (best.moveTo.x === foe.x && best.moveTo.y === foe.y) best.moveTo = null;
    return best;
  }
  // No attack reachable: advance toward the nearest hero, favour cover.
  let advance = null;
  for (const stop of stops) {
    const nearest = Math.min(...heroes.map((h) => Math.abs(h.x - stop.x) + Math.abs(h.y - stop.y)));
    const score = -nearest * 4 + tileScore(map, foe, stop.x, stop.y);
    if (!advance || score > advance.score) advance = { score, moveTo: stop, target: null };
  }
  if (advance && advance.moveTo.x === foe.x && advance.moveTo.y === foe.y) advance.moveTo = null;
  return advance || { moveTo: null, target: null };
}

export function turnOrder(units) {
  return [...units].filter((u) => !u.dead).sort((a, b) => b.spd - a.spd || a.id - b.id);
}
