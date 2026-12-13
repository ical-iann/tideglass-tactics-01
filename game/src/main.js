// Tideglass Banner — game state, input, combat resolution and turns.
import { COLS, ROWS, CLASSES, HEROES, MISSIONS, makeUnit } from './data.js';
import { key, unitAt, movementRange, pathTo, effectiveRange, tilesInRange, hasLineOfSight, dist, isFlanked } from './board.js';
import { forecast, planEnemyTurn } from './ai.js';
import { drawBattle, drawCampaign, drawEnd, pixelToTile, tileCenter, LAYOUT } from './render.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);

const state = {
  screen: 'campaign', mission: 0, unlocked: 0, cleared: [],
  map: MISSIONS[0].map, units: [], turn: 1, phase: 'hero',
  selected: null, inspect: null, hover: null, cursorKeyboard: false,
  moveTiles: null, moveRange: null, attackTiles: null, abilityTiles: null,
  abilityMode: false, forecast: null, forecastTarget: null,
  log: [], floaters: [], particles: [], buttons: [],
  banner: null, bannerAge: 9999, shake: 0, busy: false,
  stats: { kills: 0, dealt: 0, taken: 0 },
  roster: HEROES,
};

function say(msg) { statusEl.textContent = msg; }
function log(msg) { state.log.push(msg); if (state.log.length > 30) state.log.shift(); }
function banner(msg) { state.banner = msg; state.bannerAge = 0; }

function burst(x, y, color, n = 16) {
  const { cx, cy } = tileCenter(x, y);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 0.6 + Math.random() * 2.4;
    state.particles.push({
      x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
      r: 2 + Math.random() * 3.4, color, age: 0, life: 550 + Math.random() * 450,
    });
  }
}
function floater(unit, textStr, color, size = 25) {
  const { cx, cy } = tileCenter(unit.x, unit.y);
  state.floaters.push({ x: cx, y: cy - 58, text: textStr, color, size, age: 0 });
}

export function startMission(index) {
  const m = MISSIONS[index];
  state.mission = index;
  state.map = m.map;
  state.turn = 1;
  state.phase = 'hero';
  state.screen = 'battle';
  state.selected = null; state.inspect = null;
  state.hover = null; state.cursorKeyboard = false;
  state.moveTiles = null; state.attackTiles = null; state.abilityTiles = null;
  state.forecast = null; state.forecastTarget = null; state.abilityMode = false;
  state.stats = { kills: 0, dealt: 0, taken: 0 };
  state.log = [];
  let id = 1;
  state.units = [
    ...m.heroes.map(([x, y], i) => makeUnit(HEROES[i].cls, HEROES[i].name, 'hero', x, y, id++)),
    ...m.foes.map(([cls, x, y]) => makeUnit(cls, CLASSES[cls].title.replace(/^The /, ''), 'foe', x, y, id++)),
  ];
  log(`${m.name} — ${m.goal}`);
  log('Select a hero: blue = move, red = weapon range.');
  banner(m.name.toUpperCase());
  say(`${m.name}. ${m.goal}`);
  refreshButtons();
}

function living(side) { return state.units.filter((u) => !u.dead && u.side === side); }

function refreshButtons() {
  const x = LAYOUT.panelX + 14;
  const w = (LAYOUT.panelW - 40) / 2;
  if (state.screen === 'campaign') {
    state.buttons = [
      { id: 'mission0', label: '▶ Mission I', x: 120, y: 660, w: 210, h: 42, enabled: true, hot: true },
      { id: 'mission1', label: state.unlocked >= 1 ? '▶ Mission II' : '🔒 Mission II', x: 345, y: 660, w: 210, h: 42, enabled: state.unlocked >= 1 },
      { id: 'mission2', label: state.unlocked >= 2 ? '▶ Mission III' : '🔒 Mission III', x: 570, y: 660, w: 210, h: 42, enabled: state.unlocked >= 2 },
    ];
    return;
  }
  if (state.screen === 'victory' || state.screen === 'defeat') {
    state.buttons = [
      { id: 'next', label: state.screen === 'victory' && state.mission < 2 ? '▶ Next Mission' : '↻ Play Again', x: 420, y: 512, w: 200, h: 44, enabled: true, hot: true },
      { id: 'campaign', label: 'Campaign Map', x: 640, y: 512, w: 200, h: 44, enabled: true },
    ];
    return;
  }
  const sel = state.selected;
  state.buttons = [
    { id: 'ability', label: sel ? `✦ ${CLASSES[sel.cls].ability}` : '✦ Ability', x, y: 632, w, h: 40, enabled: !!(sel && !sel.acted && state.phase === 'hero' && !state.busy), hot: state.abilityMode },
    { id: 'wait', label: 'Wait', x: x + w + 12, y: 632, w, h: 40, enabled: !!(sel && !sel.acted && state.phase === 'hero' && !state.busy) },
    { id: 'endturn', label: '⏭ End Turn (Space)', x, y: 680 - 40, w: w * 2 + 12, h: 0, enabled: false },
  ];
  // End Turn sits in the objective ribbon area of the panel bottom.
  state.buttons[2] = { id: 'endturn', label: '⏭ END TURN', x, y: 592, w: w * 2 + 12, h: 34, enabled: state.phase === 'hero' && !state.busy, hot: true };
}

function clearSelection() {
  state.selected = null;
  state.moveTiles = null; state.moveRange = null;
  state.attackTiles = null; state.abilityTiles = null;
  state.abilityMode = false; state.forecast = null; state.forecastTarget = null;
}

function select(unit) {
  state.selected = unit;
  state.inspect = unit;
  state.abilityMode = false;
  state.abilityTiles = null;
  state.forecast = null; state.forecastTarget = null;
  if (unit.side === 'hero' && !unit.acted && state.phase === 'hero') {
    state.moveRange = unit.moved ? null : movementRange(state.map, state.units, unit);
    state.moveTiles = state.moveRange ? new Set(state.moveRange.cost.keys()) : null;
    if (state.moveTiles) state.moveTiles.delete(key(unit.x, unit.y));
    state.attackTiles = tilesInRange(unit, effectiveRange(state.map, unit));
  } else {
    state.moveTiles = null; state.moveRange = null;
    state.attackTiles = tilesInRange(unit, effectiveRange(state.map, unit));
  }
  sfx.select();
  say(`${unit.name} the ${CLASSES[unit.cls].title}, HP ${unit.hp}.`);
  refreshButtons();
}

function animateMove(unit, path) {
  return new Promise((resolve) => {
    if (!path.length) { resolve(); return; }
    sfx.move();
    let i = 0;
    const step = () => {
      const target = path[i];
      const fromX = unit.px; const fromY = unit.py;
      const t0 = performance.now();
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / 150);
        unit.px = fromX + (target.x - fromX) * k;
        unit.py = fromY + (target.y - fromY) * k;
        if (k < 1) requestAnimationFrame(tick);
        else {
          i++;
          if (i < path.length) step();
          else { unit.x = target.x; unit.y = target.y; unit.px = target.x; unit.py = target.y; resolve(); }
        }
      };
      requestAnimationFrame(tick);
    };
    // logical position updates at the end; keep x/y in sync per tile for safety
    const origStep = step;
    void origStep;
    step();
  });
}

async function moveSelectedTo(x, y) {
  const unit = state.selected;
  const path = pathTo(state.moveRange, unit, x, y);
  state.busy = true;
  state.moveTiles = null;
  await animateMove(unit, path);
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  unit.moved = true;
  state.busy = false;
  log(`${unit.name} moves to ${'ABCDEFGHIJKL'[x]}${y + 1}.`);
  select(unit); // refresh ranges from the new tile; moved stays true
  unit.moved = true;
  state.moveTiles = null; state.moveRange = null;
  refreshButtons();
}

function dealDamage(attacker, defender, amount, label) {
  defender.hp -= amount;
  defender.flash = 260;
  if (attacker && attacker.side === 'hero') state.stats.dealt += amount;
  if (defender.side === 'hero') state.stats.taken += amount;
  floater(defender, `-${amount}`, defender.side === 'hero' ? '#ff8a8a' : '#ffd94d', 27);
  burst(defender.x, defender.y, defender.side === 'hero' ? '#ff8a8a' : '#ffd94d', 14);
  log(`${label}: ${defender.name} takes ${amount}.`);
  if (defender.hp <= 0 && !defender.dead) {
    defender.dead = true;
    defender.hp = 0;
    if (defender.side === 'foe') state.stats.kills++;
    floater(defender, '☠ SLAIN', '#ffffff', 24);
    burst(defender.x, defender.y, '#ffffff', 26);
    log(`${defender.name} is slain!`);
    sfx.death();
  }
}

function checkEnd() {
  if (!living('foe').length) {
    state.screen = 'victory';
    if (!state.cleared.includes(state.mission)) state.cleared.push(state.mission);
    state.unlocked = Math.max(state.unlocked, Math.min(2, state.mission + 1));
    banner('VICTORY');
    sfx.win();
    refreshButtons();
    return true;
  }
  if (!living('hero').length) {
    state.screen = 'defeat';
    banner('DEFEAT');
    sfx.lose();
    refreshButtons();
    return true;
  }
  return false;
}

function attack(attacker, defender, opts = {}) {
  const f = forecast(state.map, state.units, attacker, defender, opts.bonus || 0);
  const amount = opts.flat ?? f.damage;
  if (attacker.range > 1) sfx.shoot(); else sfx.hit();
  state.shake = defender.side === 'hero' ? 7 : 5;
  dealDamage(attacker, defender, amount, `${attacker.name} ${opts.verb || 'strikes'} ${defender.name}`);
  if (!defender.dead && !opts.noCounter && dist(attacker, defender) <= effectiveRange(state.map, defender)
      && hasLineOfSight(state.map, defender, attacker)) {
    const counter = Math.max(1, Math.floor(defender.dmg / 2) - attacker.def);
    setTimeout(() => {
      if (!attacker.dead && !defender.dead) dealDamage(defender, attacker, counter, `${defender.name} counters`);
      checkEnd();
    }, 320);
  }
  return f;
}

function useAbility(unit, targetTile, targetUnit) {
  const kind = CLASSES[unit.cls].abilityKind;
  unit.acted = true;
  if (kind === 'nova') {
    sfx.nova(); state.shake = 10;
    burst(targetTile.x, targetTile.y, '#c792ea', 42);
    floater({ x: targetTile.x, y: targetTile.y }, '✦ NOVA', '#e6ccff', 28);
    const victims = living(unit.side === 'hero' ? 'foe' : 'hero')
      .filter((u) => Math.abs(u.x - targetTile.x) <= 1 && Math.abs(u.y - targetTile.y) <= 1);
    if (!victims.length) log(`${unit.name}'s nova scorches empty ground.`);
    for (const v of victims) dealDamage(unit, v, Math.max(1, 7 - v.def), `${unit.name}'s nova hits ${v.name}`);
  } else if (kind === 'heal' && targetUnit) {
    sfx.heal();
    const healed = Math.min(14, targetUnit.maxHp - targetUnit.hp);
    targetUnit.hp += healed;
    targetUnit.rooted = 0; targetUnit.stunned = 0;
    floater(targetUnit, `+${healed} HP`, '#9be89b', 26);
    burst(targetUnit.x, targetUnit.y, '#9be89b', 20);
    log(`${unit.name} mends ${targetUnit.name} for ${healed}.`);
  } else if (kind === 'pin' && targetUnit) {
    sfx.shoot();
    dealDamage(unit, targetUnit, Math.max(1, 6 - targetUnit.def), `${unit.name} pins ${targetUnit.name}`);
    if (!targetUnit.dead) { targetUnit.rooted = 1; floater(targetUnit, '⛓ ROOTED', '#ffd94d', 20); }
  } else if (kind === 'twin' && targetUnit) {
    const flankBonus = isFlanked(state.units, unit, targetUnit) ? 4 : 0;
    sfx.hit();
    dealDamage(unit, targetUnit, Math.max(1, 6 + flankBonus - targetUnit.def), `${unit.name}'s first fang`);
    if (!targetUnit.dead) {
      setTimeout(() => { if (!targetUnit.dead) dealDamage(unit, targetUnit, Math.max(1, 6 - targetUnit.def), `${unit.name}'s second fang`); checkEnd(); }, 300);
    }
  } else if (kind === 'slam' && targetUnit) {
    sfx.hit(); state.shake = 9;
    dealDamage(unit, targetUnit, Math.max(1, 6 - targetUnit.def), `${unit.name} slams ${targetUnit.name}`);
    if (!targetUnit.dead) {
      const dx = Math.sign(targetUnit.x - unit.x);
      const dy = Math.sign(targetUnit.y - unit.y);
      const nx = targetUnit.x + dx; const ny = targetUnit.y + dy;
      const blocked = nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS
        || !['.', 'F', 'H', 'B', 'S'].includes(state.map[ny][nx])
        || unitAt(state.units, nx, ny);
      if (blocked) {
        targetUnit.stunned = 1;
        floater(targetUnit, '✦ STUNNED', '#ffd94d', 20);
        log(`${targetUnit.name} is slammed into an obstacle — stunned!`);
      } else {
        targetUnit.x = nx; targetUnit.y = ny; targetUnit.px = nx; targetUnit.py = ny;
        log(`${targetUnit.name} is shoved back.`);
      }
    }
  }
  clearSelection();
  refreshButtons();
  checkEnd();
}

function abilityTargets(unit) {
  const kind = CLASSES[unit.cls].abilityKind;
  const range = kind === 'nova' ? 3 : kind === 'heal' || kind === 'pin' ? 3 + (kind === 'pin' ? 1 : 0) : 1;
  return tilesInRange(unit, range);
}

async function endTurn() {
  if (state.phase !== 'hero' || state.busy || state.screen !== 'battle') return;
  clearSelection();
  state.phase = 'foe';
  banner('ENEMY TURN');
  sfx.turn();
  refreshButtons();
  await new Promise((r) => setTimeout(r, 650));
  for (const foe of living('foe')) {
    if (state.screen !== 'battle') return;
    if (foe.stunned > 0) { log(`${foe.name} is stunned and loses its turn.`); continue; }
    state.inspect = foe;
    const plan = planEnemyTurn(state.map, state.units, foe);
    if (plan.moveTo) {
      const range = movementRange(state.map, state.units, foe);
      const path = pathTo(range, foe, plan.moveTo.x, plan.moveTo.y);
      state.busy = true;
      await animateMove(foe, path);
      foe.x = plan.moveTo.x; foe.y = plan.moveTo.y; foe.px = foe.x; foe.py = foe.y;
      state.busy = false;
    }
    if (plan.target && !plan.target.dead) {
      if (plan.useAbility && CLASSES[foe.cls].abilityKind === 'nova') {
        useAbility(foe, { x: plan.target.x, y: plan.target.y }, plan.target);
      } else {
        attack(foe, plan.target, { verb: 'attacks' });
      }
      await new Promise((r) => setTimeout(r, 560));
      if (checkEnd()) return;
    } else {
      await new Promise((r) => setTimeout(r, 240));
    }
  }
  // new hero turn: shrine healing, status ticks, fresh actions
  state.turn++;
  state.phase = 'hero';
  for (const u of state.units) {
    if (u.dead) continue;
    if (u.rooted > 0) u.rooted--;
    if (u.stunned > 0) u.stunned--;
    u.moved = false; u.acted = false;
    if (u.side === 'hero' && state.map[u.y][u.x] === 'S' && u.hp < u.maxHp) {
      const healed = Math.min(4, u.maxHp - u.hp);
      u.hp += healed;
      floater(u, `✦ +${healed}`, '#9be89b', 21);
      log(`The shrine mends ${u.name} for ${healed}.`);
    }
  }
  banner(`TURN ${state.turn} — YOUR MOVE`);
  sfx.turn();
  log(`— Turn ${state.turn} —`);
  refreshButtons();
  checkEnd();
}

function onTileClick(tile) {
  if (state.screen !== 'battle' || state.phase !== 'hero' || state.busy) return;
  const clicked = unitAt(state.units, tile.x, tile.y);
  const sel = state.selected;
  if (sel && state.abilityMode && !sel.acted) {
    const kind = CLASSES[sel.cls].abilityKind;
    const inAbility = state.abilityTiles?.some((t) => t.x === tile.x && t.y === tile.y);
    if (inAbility) {
      if (kind === 'nova') { useAbility(sel, tile, clicked); return; }
      if (kind === 'heal' && clicked && clicked.side === 'hero') { useAbility(sel, tile, clicked); return; }
      if (kind !== 'heal' && clicked && clicked.side === 'foe') { useAbility(sel, tile, clicked); return; }
    }
    sfx.denied();
    return;
  }
  if (sel && !sel.acted && clicked && clicked.side === 'foe'
      && dist(sel, clicked) <= effectiveRange(state.map, sel)
      && hasLineOfSight(state.map, sel, clicked)) {
    sel.acted = true;
    attack(sel, clicked);
    clearSelection();
    refreshButtons();
    setTimeout(checkEnd, 380);
    return;
  }
  if (clicked && clicked.side === 'hero') { select(clicked); return; }
  if (sel && !sel.moved && !sel.acted && state.moveTiles?.has(key(tile.x, tile.y))) {
    moveSelectedTo(tile.x, tile.y);
    return;
  }
  if (clicked) { select(clicked); return; }
  clearSelection();
  state.inspect = null;
  refreshButtons();
}

function onButton(id) {
  if (id.startsWith('mission')) {
    const i = Number(id.slice(7));
    if (i <= state.unlocked) { sfx.turn(); startMission(i); }
    return;
  }
  if (id === 'campaign') { state.screen = 'campaign'; clearSelection(); refreshButtons(); return; }
  if (id === 'next') {
    startMission(state.screen === 'victory' && state.mission < 2 ? state.mission + 1 : state.mission);
    return;
  }
  if (id === 'endturn') { endTurn(); return; }
  if (id === 'wait' && state.selected) {
    state.selected.acted = true;
    log(`${state.selected.name} waits.`);
    clearSelection(); refreshButtons();
    return;
  }
  if (id === 'ability' && state.selected && !state.selected.acted) {
    state.abilityMode = !state.abilityMode;
    state.abilityTiles = state.abilityMode ? abilityTargets(state.selected) : null;
    log(state.abilityMode
      ? `${state.selected.name}: choose a target for ${CLASSES[state.selected.cls].ability}.`
      : 'Ability cancelled.');
    sfx.select();
    refreshButtons();
  }
}

function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((evt.clientX - rect.left) / rect.width) * 1280,
    y: ((evt.clientY - rect.top) / rect.height) * 720,
  };
}

// Shared by mouse hover and the arrow-key cursor so both get the same
// terrain card, inspect panel and live damage forecast.
function updateHover(tile) {
  state.hover = state.screen === 'battle' ? tile : null;
  state.forecast = null; state.forecastTarget = null;
  if (state.hover && state.selected && state.selected.side === 'hero' && !state.selected.acted) {
    const foe = unitAt(state.units, state.hover.x, state.hover.y);
    if (foe && foe.side === 'foe' && dist(state.selected, foe) <= effectiveRange(state.map, state.selected)) {
      state.forecast = forecast(state.map, state.units, state.selected, foe);
      state.forecastTarget = foe;
      state.inspect = foe;
    }
  }
}

canvas.addEventListener('mousemove', (evt) => {
  const p = canvasPos(evt);
  state.cursorKeyboard = false;
  updateHover(pixelToTile(p.x, p.y));
});
canvas.addEventListener('click', (evt) => {
  const p = canvasPos(evt);
  for (const b of state.buttons) {
    if (b.enabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      onButton(b.id);
      return;
    }
  }
  const tile = pixelToTile(p.x, p.y);
  if (tile) onTileClick(tile);
});
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
window.addEventListener('keydown', (evt) => {
  if (ARROWS[evt.key] && state.screen === 'battle') {
    // Arrow keys move the tile cursor (clamped to the board); the first
    // press lands on the selected hero, else the first living hero.
    evt.preventDefault();
    const [dx, dy] = ARROWS[evt.key];
    const anchor = state.hover || state.selected || living('hero')[0] || { x: 0, y: 0 };
    state.cursorKeyboard = true;
    updateHover({
      x: Math.max(0, Math.min(COLS - 1, anchor.x + dx)),
      y: Math.max(0, Math.min(ROWS - 1, anchor.y + dy)),
    });
    sfx.select();
  } else if (evt.key === 'Enter' && state.screen === 'battle' && state.hover) {
    // Enter clicks the cursor tile: select / move / attack / ability target.
    // (Space stays End Turn.)
    evt.preventDefault();
    onTileClick(state.hover);
  } else if (evt.code === 'Space') { evt.preventDefault(); endTurn(); }
  else if (evt.key === 'a' || evt.key === 'A') onButton('ability');
  else if (evt.key === 'm' || evt.key === 'M') { log(toggleMute() ? 'Sound off.' : 'Sound on.'); }
  else if (evt.key === 'Escape') { clearSelection(); refreshButtons(); }
  else if (evt.key === 'Tab') {
    evt.preventDefault();
    const ready = living('hero').filter((u) => !u.acted);
    if (ready.length) {
      const idx = ready.indexOf(state.selected);
      const next = ready[(idx + 1) % ready.length];
      select(next);
      state.cursorKeyboard = true;
      updateHover({ x: next.x, y: next.y });
    }
  }
});

// --- screenshot presets: real game states, posed for the dossier ---
function poseShot(n) {
  if (n === 3) {
    state.screen = 'campaign';
    state.unlocked = 1;
    state.cleared = [0];
    refreshButtons();
    return;
  }
  startMission(n === 4 ? 2 : 0);
  const byName = (name) => state.units.find((u) => u.name === name);
  if (n === 1) {
    // Mid-battle: Sella on the hill, move + range shown, forecast up.
    const sella = byName('Sella');
    sella.x = 4; sella.y = 1; sella.px = 4; sella.py = 1;
    const bram = byName('Bram'); bram.x = 6; bram.y = 3; bram.px = 6; bram.py = 3;
    const perrin = byName('Perrin'); perrin.x = 6; perrin.y = 4; perrin.px = 6; perrin.py = 4;
    const nix = byName('Nix'); nix.x = 3; nix.y = 5; nix.px = 3; nix.py = 5;
    const odile = byName('Odile'); odile.x = 2; odile.y = 3; odile.px = 2; odile.py = 3;
    state.turn = 3;
    const brute = state.units.find((u) => u.cls === 'brute');
    brute.hp = 21;
    select(sella);
    state.hover = { x: brute.x, y: brute.y };
    // Sella cannot reach that brute; forecast against the nearer wraith instead
    const wraith = state.units.find((u) => u.cls === 'wraith');
    wraith.x = 7; wraith.y = 2; wraith.px = 7; wraith.py = 2; wraith.hp = 14;
    state.hover = { x: 7, y: 2 };
    state.forecast = forecast(state.map, state.units, sella, wraith);
    state.forecastTarget = wraith;
    state.inspect = wraith;
    log('Bram holds the bridge. Perrin flanks the brute.');
    log('Sella sights the Fen Wraith from Glass Hill.');
    state.bannerAge = 9999;
  } else if (n === 2) {
    // Nix targets a Surge Nova on a packed enemy group.
    const nix = byName('Nix'); nix.x = 6; nix.y = 4; nix.px = 6; nix.py = 4;
    const bram = byName('Bram'); bram.x = 5; bram.y = 3; bram.px = 5; bram.py = 3; bram.hp = 26;
    const sella = byName('Sella'); sella.x = 3; sella.y = 2; sella.px = 3; sella.py = 2;
    const odile = byName('Odile'); odile.x = 4; odile.y = 6; odile.px = 4; odile.py = 6;
    const perrin = byName('Perrin'); perrin.x = 7; perrin.y = 6; perrin.px = 7; perrin.py = 6;
    const foes = living('foe');
    const spots = [[8, 3], [9, 3], [8, 4], [9, 5], [10, 2], [10, 6]];
    foes.forEach((f, i) => { f.x = spots[i][0]; f.y = spots[i][1]; f.px = f.x; f.py = f.y; });
    foes[0].hp = 19; foes[2].hp = 12;
    state.turn = 4;
    select(nix);
    state.abilityMode = true;
    state.abilityTiles = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) state.abilityTiles.push({ x: 8 + dx, y: 4 + dy });
    state.hover = { x: 8, y: 4 };
    state.inspect = nix;
    burst(8, 4, '#c792ea', 30);
    log('Nix channels Surge Nova — three foes in the blast.');
    log('Forest cover saved the spitter last turn (−2).');
    state.bannerAge = 9999;
    refreshButtons();
  } else if (n === 4) {
    state.turn = 7;
    state.stats = { kills: 8, dealt: 186, taken: 74 };
    for (const foe of living('foe')) { foe.dead = true; foe.hp = 0; }
    const bram = byName('Bram'); bram.hp = 18;
    const nix = byName('Nix'); nix.hp = 9;
    state.screen = 'victory';
    state.cleared = [0, 1, 2];
    state.unlocked = 2;
    refreshButtons();
  }
}

const shot = Number(params.get('shot') || 0);
if (shot >= 1 && shot <= 4) poseShot(shot);
else refreshButtons();

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  state.bannerAge += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 0.03);
  for (const u of state.units) if (u.flash > 0) u.flash -= dt;
  state.floaters = state.floaters.filter((f) => (f.age += dt) < 1150);
  state.particles = state.particles.filter((p) => {
    p.age += dt; p.x += p.vx; p.y += p.vy; p.vy += 0.05;
    return p.age < p.life;
  });
  if (state.screen === 'campaign') drawCampaign(ctx, state, now);
  else if (state.screen === 'victory') drawEnd(ctx, state, now, true);
  else if (state.screen === 'defeat') drawEnd(ctx, state, now, false);
  else drawBattle(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
