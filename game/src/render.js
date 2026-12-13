// Canvas renderer: terrain, unit silhouettes, ranges, HUD and screens.
import { COLS, ROWS, CLASSES, TERRAIN, MISSIONS } from './data.js';
import { turnOrder } from './ai.js';

export const LAYOUT = { bx: 24, by: 96, tile: 72, panelX: 904, panelW: 352 };
export const boardW = COLS * LAYOUT.tile;
export const boardH = ROWS * LAYOUT.tile;

export function tileCenter(x, y) {
  return { cx: LAYOUT.bx + x * LAYOUT.tile + LAYOUT.tile / 2, cy: LAYOUT.by + y * LAYOUT.tile + LAYOUT.tile / 2 };
}
export function pixelToTile(px, py) {
  const x = Math.floor((px - LAYOUT.bx) / LAYOUT.tile);
  const y = Math.floor((py - LAYOUT.by) / LAYOUT.tile);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 'bold', font = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size, color, lh = size + 5) {
  ctx.font = `${size}px Georgia, serif`;
  const words = String(s).split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'left', 'normal');
      line = w; yy += lh;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', 'normal');
  return yy + lh;
}

const TILE_COLORS = {
  '.': ['#d9c9a3', '#cfbd93'], F: ['#7fae5a', '#719c4e'], H: ['#c8a86b', '#b99655'],
  W: ['#2e7fa8', '#2a7398'], B: ['#a97c50', '#9a6f45'], S: ['#e8dcc0', '#dccdaa'],
  R: ['#8d8578', '#7e7668'],
};

function drawTerrainTile(ctx, ch, x, y, t) {
  const { bx, by, tile } = LAYOUT;
  const px = bx + x * tile;
  const py = by + y * tile;
  const [a, b] = TILE_COLORS[ch] || TILE_COLORS['.'];
  ctx.fillStyle = (x + y) % 2 ? a : b;
  ctx.fillRect(px, py, tile, tile);
  // deterministic speckle so the flats never look flat
  ctx.fillStyle = 'rgba(90,70,40,.18)';
  const seed = (x * 37 + y * 91) % 5;
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(px + 8 + ((seed * 13 + i * 23) % 52), py + 10 + ((seed * 7 + i * 19) % 48), 3, 2);
  }
  if (ch === 'W') {
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20 + Math.sin(t / 500 + x + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + 24, wy - 6, px + 38, wy);
      ctx.quadraticCurveTo(px + 52, wy + 6, px + 64, wy);
      ctx.stroke();
    }
  } else if (ch === 'F') {
    for (const [ox, oy, s] of [[20, 44, 1], [46, 38, 1.2], [34, 56, 0.85]]) {
      ctx.fillStyle = '#5d4426';
      ctx.fillRect(px + ox - 2, py + oy, 4, 12);
      ctx.fillStyle = '#2f6b2f';
      ctx.beginPath(); ctx.arc(px + ox, py + oy - 8 * s, 13 * s, 0, 7); ctx.fill();
      ctx.fillStyle = '#3d8a3d';
      ctx.beginPath(); ctx.arc(px + ox - 5, py + oy - 14 * s, 9 * s, 0, 7); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(120,85,35,.65)';
    ctx.lineWidth = 2;
    for (const r of [26, 18, 10]) {
      ctx.beginPath(); ctx.ellipse(px + 36, py + 40, r, r * 0.55, 0, 0, 7); ctx.stroke();
    }
    text(ctx, '▲', px + 36, py + 18, 15, '#7a5a20', 'center');
  } else if (ch === 'B') {
    ctx.fillStyle = '#8a6238';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 6 + i * 17, tile - 6, 12);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.fillRect(px + 10, py, 4, tile); ctx.fillRect(px + tile - 14, py, 4, tile);
  } else if (ch === 'S') {
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(px + 36, py + 34, 20 + Math.sin(t / 400) * 2, 0, 7); ctx.fill();
    ctx.fillStyle = '#b8a888';
    ctx.fillRect(px + 12, py + 18, 7, 34); ctx.fillRect(px + 53, py + 18, 7, 34);
    ctx.fillRect(px + 8, py + 12, 56, 7);
    text(ctx, '✦', px + 36, py + 36, 24, '#c9920e', 'center');
  } else if (ch === 'R') {
    ctx.fillStyle = '#6e675c';
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 60); ctx.lineTo(px + 22, py + 22); ctx.lineTo(px + 44, py + 12);
    ctx.lineTo(px + 62, py + 34); ctx.lineTo(px + 60, py + 60); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#948b7c';
    ctx.beginPath();
    ctx.moveTo(px + 22, py + 22); ctx.lineTo(px + 44, py + 12); ctx.lineTo(px + 46, py + 40);
    ctx.lineTo(px + 28, py + 44); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(60,45,25,.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
}

function drawWeapon(ctx, cls, cx, cy, s, color, dark) {
  ctx.lineCap = 'round';
  if (cls === 'warden' || cls === 'boss') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - 16 * s, cy - 4 * s); ctx.lineTo(cx - 2 * s, cy - 8 * s);
    ctx.lineTo(cx - 2 * s, cy + 12 * s); ctx.lineTo(cx - 9 * s, cy + 20 * s);
    ctx.lineTo(cx - 16 * s, cy + 12 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '✦', cx - 9 * s, cy + 3 * s, 13 * s, dark, 'center');
    ctx.strokeStyle = '#e8e8f0'; ctx.lineWidth = 3.5 * s;
    ctx.beginPath(); ctx.moveTo(cx + 13 * s, cy + 8 * s); ctx.lineTo(cx + 24 * s, cy - 16 * s); ctx.stroke();
  } else if (cls === 'longbow' || cls === 'spitter') {
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3.5 * s;
    ctx.beginPath(); ctx.arc(cx + 14 * s, cy, 18 * s, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.4;
    const ex = cx + 14 * s + Math.cos(1.25) * 18 * s;
    ctx.beginPath();
    ctx.moveTo(ex, cy - Math.sin(1.25) * 18 * s); ctx.lineTo(ex, cy + Math.sin(1.25) * 18 * s); ctx.stroke();
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.moveTo(cx + 2 * s, cy); ctx.lineTo(cx + 28 * s, cy); ctx.stroke();
  } else if (cls === 'tidecaller' || cls === 'hexer' || cls === 'mender') {
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3.5 * s;
    ctx.beginPath(); ctx.moveTo(cx + 15 * s, cy + 20 * s); ctx.lineTo(cx + 19 * s, cy - 18 * s); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cx + 20 * s, cy - 22 * s, 7 * s, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.arc(cx + 18 * s, cy - 24 * s, 2.4 * s, 0, 7); ctx.fill();
  } else if (cls === 'skimmer' || cls === 'wraith') {
    ctx.strokeStyle = '#e8e8f0'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(cx - 14 * s, cy + 6 * s); ctx.lineTo(cx - 25 * s, cy - 8 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 14 * s, cy + 6 * s); ctx.lineTo(cx + 25 * s, cy - 8 * s); ctx.stroke();
  } else if (cls === 'brute') {
    ctx.strokeStyle = '#5d4426'; ctx.lineWidth = 6 * s;
    ctx.beginPath(); ctx.moveTo(cx + 16 * s, cy + 14 * s); ctx.lineTo(cx + 28 * s, cy - 18 * s); ctx.stroke();
    ctx.fillStyle = '#7e7668';
    ctx.beginPath(); ctx.arc(cx + 29 * s, cy - 20 * s, 8 * s, 0, 7); ctx.fill();
  }
}

export function drawUnit(ctx, unit, t, opts = {}) {
  const c = CLASSES[unit.cls];
  const { cx, cy } = tileCenter(unit.px, unit.py);
  const big = unit.cls === 'boss' || unit.cls === 'brute';
  const s = big ? 1.18 : 1;
  const bob = Math.sin(t / 420 + unit.id * 1.7) * 1.6;
  const done = unit.side === 'hero' && unit.acted && opts.dimDone;
  ctx.save();
  if (unit.flash > 0) ctx.translate((Math.random() - 0.5) * 4, 0);
  ctx.globalAlpha = done ? 0.55 : unit.cls === 'wraith' ? 0.92 : 1;
  // shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 26 * s, 20 * s, 6 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? '#ffd94d' : '#ff5a5a';
  ctx.lineWidth = opts.selected ? 4 : 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 26 * s, 22 * s, 7.5 * s, 0, 0, 7); ctx.stroke();
  // cloak body
  const topY = cy - 14 * s + bob;
  ctx.fillStyle = unit.flash > 0 ? '#ffffff' : c.dark;
  ctx.beginPath();
  ctx.moveTo(cx - 15 * s, cy + 25 * s);
  ctx.quadraticCurveTo(cx - 13 * s, topY, cx, topY - 4 * s);
  ctx.quadraticCurveTo(cx + 13 * s, topY, cx + 15 * s, cy + 25 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = unit.flash > 0 ? '#ffe9e9' : c.color;
  ctx.beginPath();
  ctx.moveTo(cx - 11 * s, cy + 25 * s);
  ctx.quadraticCurveTo(cx - 9 * s, topY + 4 * s, cx, topY);
  ctx.quadraticCurveTo(cx + 9 * s, topY + 4 * s, cx + 11 * s, cy + 25 * s);
  ctx.closePath(); ctx.fill();
  // head + class headgear
  ctx.fillStyle = unit.cls === 'wraith' ? '#dff6f7' : '#f2c79b';
  ctx.beginPath(); ctx.arc(cx, cy - 20 * s + bob, 9.5 * s, 0, 7); ctx.fill();
  if (unit.cls === 'warden') {
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath(); ctx.arc(cx, cy - 23 * s + bob, 10 * s, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 10 * s, cy - 24 * s + bob, 20 * s, 3.5 * s);
  } else if (unit.cls === 'boss') {
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.moveTo(cx - 11 * s, cy - 26 * s + bob);
    for (let i = 0; i < 4; i++) {
      ctx.lineTo(cx + (-8 + i * 5.5) * s, cy - 38 * s + bob);
      ctx.lineTo(cx + (-5 + i * 5.5) * s, cy - 27 * s + bob);
    }
    ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'hexer' || unit.cls === 'tidecaller') {
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.moveTo(cx - 13 * s, cy - 26 * s + bob); ctx.lineTo(cx + 3 * s, cy - 46 * s + bob);
    ctx.lineTo(cx + 13 * s, cy - 26 * s + bob); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'skimmer' || unit.cls === 'longbow') {
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.arc(cx, cy - 21 * s + bob, 11 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  } else if (unit.cls === 'mender') {
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(cx, cy - 34 * s + bob, 9 * s, 3.4 * s, 0, 0, 7); ctx.stroke();
  } else if (unit.cls === 'brute') {
    ctx.fillStyle = '#e8dcc0';
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + d * 8 * s, cy - 27 * s + bob);
      ctx.lineTo(cx + d * 17 * s, cy - 38 * s + bob);
      ctx.lineTo(cx + d * 12 * s, cy - 24 * s + bob);
      ctx.closePath(); ctx.fill();
    }
  }
  // eyes
  ctx.fillStyle = '#1c2430';
  ctx.beginPath(); ctx.arc(cx - 3.4 * s, cy - 20 * s + bob, 1.5 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 3.4 * s, cy - 20 * s + bob, 1.5 * s, 0, 7); ctx.fill();
  drawWeapon(ctx, unit.cls, cx, cy + bob, s, c.color, c.dark);
  ctx.restore();
  // HP bar + name
  const w = 54;
  ctx.fillStyle = 'rgba(10,16,24,.78)';
  rr(ctx, cx - w / 2, cy - 52 * s, w, 9, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58d158' : frac > 0.25 ? '#f2b544' : '#e05252';
  if (frac > 0) { rr(ctx, cx - w / 2 + 1, cy - 51 * s, (w - 2) * frac, 7, 3); ctx.fill(); }
  text(ctx, `${unit.name} ${unit.hp}`, cx, cy - 60 * s, 12.5, '#ffffff', 'center');
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 4;
  text(ctx, `${unit.name} ${unit.hp}`, cx, cy - 60 * s, 12.5, '#ffffff', 'center');
  ctx.restore();
  if (unit.rooted > 0) text(ctx, '⛓ ROOTED', cx, cy + 38, 11, '#ffd94d', 'center');
  if (unit.stunned > 0) text(ctx, '✦ STUNNED', cx, cy + 38, 11, '#ffd94d', 'center');
}

function drawRanges(ctx, state, t) {
  const { bx, by, tile } = LAYOUT;
  if (state.moveTiles) {
    for (const k of state.moveTiles) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(64,156,255,.42)';
      ctx.fillRect(bx + x * tile + 2, by + y * tile + 2, tile - 4, tile - 4);
      ctx.strokeStyle = 'rgba(160,210,255,.9)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx + x * tile + 2.5, by + y * tile + 2.5, tile - 5, tile - 5);
    }
  }
  if (state.attackTiles) {
    for (const { x, y } of state.attackTiles) {
      const foe = state.units.find((u) => !u.dead && u.x === x && u.y === y && u.side !== state.selected?.side);
      ctx.fillStyle = foe ? 'rgba(255,60,60,.40)' : 'rgba(255,90,60,.16)';
      ctx.fillRect(bx + x * tile + 3, by + y * tile + 3, tile - 6, tile - 6);
      if (foe) {
        ctx.strokeStyle = '#ff4040'; ctx.lineWidth = 2.6;
        ctx.strokeRect(bx + x * tile + 3.5, by + y * tile + 3.5, tile - 7, tile - 7);
        text(ctx, '⚔', bx + x * tile + tile - 13, by + y * tile + 14, 17, '#ffffff', 'center');
      }
    }
  }
  if (state.abilityTiles) {
    for (const { x, y } of state.abilityTiles) {
      ctx.fillStyle = 'rgba(199,146,234,.45)';
      ctx.fillRect(bx + x * tile + 2, by + y * tile + 2, tile - 4, tile - 4);
      ctx.strokeStyle = '#e6ccff'; ctx.lineWidth = 2;
      ctx.strokeRect(bx + x * tile + 2.5, by + y * tile + 2.5, tile - 5, tile - 5);
    }
  }
  if (state.hover) {
    const { x, y } = state.hover;
    ctx.strokeStyle = `rgba(255,255,255,${0.65 + Math.sin(t / 180) * 0.3})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx + x * tile + 1.5, by + y * tile + 1.5, tile - 3, tile - 3);
    if (state.cursorKeyboard) {
      // Gold corner brackets mark the arrow-key cursor (Enter clicks it),
      // so it reads differently from plain mouse hover.
      const px = bx + x * tile; const py = by + y * tile; const L = 18;
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      for (const [cx, cy, sx, sy] of [[px, py, 1, 1], [px + tile, py, -1, 1], [px, py + tile, 1, -1], [px + tile, py + tile, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * L, cy + sy * 2);
        ctx.lineTo(cx + sx * 2, cy + sy * 2);
        ctx.lineTo(cx + sx * 2, cy + sy * L);
        ctx.stroke();
      }
    }
  }
  if (state.selected && !state.selected.dead) {
    const { cx, cy } = tileCenter(state.selected.x, state.selected.y);
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 34 + Math.sin(t / 240) * 2.5, 0, 7);
    ctx.stroke();
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(8,20,32,.92)';
  ctx.fillRect(0, 0, 1280, 84);
  ctx.fillStyle = '#f2b544';
  ctx.fillRect(0, 84, 1280, 3);
  text(ctx, '⚜ TIDEGLASS BANNER', 24, 28, 25, '#ffd94d');
  text(ctx, `${MISSIONS[state.mission].name}   ·   Turn ${state.turn}`, 24, 60, 16, '#cfe6f5', 'left', 'normal');
  const phaseLabel = state.phase === 'hero' ? 'YOUR MOVE' : state.phase === 'foe' ? 'ENEMY TURN' : state.phase.toUpperCase();
  ctx.fillStyle = state.phase === 'hero' ? '#2f7d32' : '#a33b3b';
  rr(ctx, 1088, 14, 168, 34, 17); ctx.fill();
  text(ctx, phaseLabel, 1172, 32, 17, '#ffffff', 'center');
  text(ctx, 'Arrows+Enter = cursor · Space = end · A · M', 1256, 66, 13, '#9fc3d8', 'right', 'normal');
  // turn-order strip: fastest first, heroes gold, foes red
  text(ctx, 'TURN ORDER', 468, 20, 12, '#9fc3d8', 'center');
  const order = turnOrder(state.units).slice(0, 13);
  order.forEach((u, i) => {
    const cx = 340 + i * 47;
    const c = CLASSES[u.cls];
    ctx.fillStyle = u.side === 'hero' ? '#3d2f10' : '#3d1414';
    rr(ctx, cx - 20, 32, 40, 42, 8); ctx.fill();
    ctx.strokeStyle = state.selected === u ? '#ffd94d' : u.side === 'hero' ? '#f2b544' : '#e05252';
    ctx.lineWidth = state.selected === u ? 3 : 1.6;
    rr(ctx, cx - 20, 32, 40, 42, 8); ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(cx, 48, 10, 0, 7); ctx.fill();
    text(ctx, c.glyph, cx, 49, 13, '#14202e', 'center');
    text(ctx, `${u.spd}`, cx, 67, 11, '#cfe6f5', 'center');
  });
}

function statLine(ctx, label, value, x, y, w) {
  text(ctx, label, x, y, 14, '#9fc3d8', 'left', 'normal');
  text(ctx, String(value), x + w, y, 15, '#ffffff', 'right');
}

function drawPanel(ctx, state) {
  const x = LAYOUT.panelX;
  const w = LAYOUT.panelW;
  ctx.fillStyle = 'rgba(10,24,38,.94)';
  rr(ctx, x, 96, w, 576, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(242,181,68,.55)'; ctx.lineWidth = 1.6;
  rr(ctx, x, 96, w, 576, 12); ctx.stroke();
  let y = 122;
  const sel = state.inspect || state.selected;
  if (sel) {
    const c = CLASSES[sel.cls];
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(x + 34, y + 14, 21, 0, 7); ctx.fill();
    text(ctx, c.glyph, x + 34, y + 15, 22, '#14202e', 'center');
    text(ctx, sel.name, x + 66, y + 4, 24, '#ffffff');
    text(ctx, `${c.title} · ${sel.side === 'hero' ? 'Hero' : 'Enemy'}`, x + 66, y + 30, 15, '#9fc3d8', 'left', 'normal');
    y += 56;
    // HP bar
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    rr(ctx, x + 18, y, w - 36, 16, 8); ctx.fill();
    ctx.fillStyle = sel.hp / sel.maxHp > 0.35 ? '#58d158' : '#e05252';
    rr(ctx, x + 18, y, Math.max(10, (w - 36) * sel.hp / sel.maxHp), 16, 8); ctx.fill();
    text(ctx, `HP ${sel.hp} / ${sel.maxHp}`, x + w / 2, y + 8, 13, '#0c1a28', 'center');
    y += 34;
    const colW = (w - 52) / 2;
    statLine(ctx, 'MOVE', sel.move, x + 18, y, colW);
    statLine(ctx, 'RANGE', sel.range, x + 34 + colW, y, colW); y += 24;
    statLine(ctx, 'DAMAGE', sel.dmg, x + 18, y, colW);
    statLine(ctx, 'DEFENCE', sel.def, x + 34 + colW, y, colW); y += 24;
    statLine(ctx, 'SPEED', sel.spd, x + 18, y, colW);
    statLine(ctx, 'STATUS', sel.stunned > 0 ? 'Stunned' : sel.rooted > 0 ? 'Rooted' : sel.acted ? 'Done' : 'Ready', x + 34 + colW, y, colW);
    y += 30;
    ctx.fillStyle = 'rgba(199,146,234,.16)';
    rr(ctx, x + 14, y - 12, w - 28, 62, 9); ctx.fill();
    text(ctx, `✦ ${c.ability}`, x + 26, y + 2, 16, '#e6ccff');
    wrap(ctx, c.abilityText, x + 26, y + 24, w - 52, 13.5, '#d8e6f2', 17);
    y += 66;
    y = wrap(ctx, c.blurb, x + 18, y, w - 36, 13.5, '#9fc3d8', 17) + 2;
  } else {
    text(ctx, 'Select a hero', x + 18, y + 8, 22, '#ffffff');
    y = wrap(ctx, 'Blue tiles are where they can move. Red tiles are weapon range. Hover a foe for a damage forecast before you commit.', x + 18, y + 40, w - 36, 15, '#cfe6f5', 20) + 8;
  }
  // forecast card
  if (state.forecast && state.forecastTarget) {
    const f = state.forecast;
    const tgt = state.forecastTarget;
    ctx.fillStyle = f.kills ? 'rgba(88,209,88,.20)' : 'rgba(255,90,60,.18)';
    rr(ctx, x + 14, y - 10, w - 28, 86, 9); ctx.fill();
    ctx.strokeStyle = f.kills ? '#58d158' : '#ff7a5c'; ctx.lineWidth = 1.6;
    rr(ctx, x + 14, y - 10, w - 28, 86, 9); ctx.stroke();
    text(ctx, `⚔ FORECAST vs ${tgt.name}`, x + 26, y + 4, 16, '#ffffff');
    const bits = [`${f.damage} damage`];
    if (f.cover) bits.push(`cover −${f.cover}`);
    if (f.flank) bits.push('flank +2');
    if (f.hillBonus) bits.push('hill +2');
    text(ctx, bits.join('  ·  '), x + 26, y + 28, 15, '#ffd9c9', 'left', 'normal');
    text(ctx, f.kills ? '☠ LETHAL — this kills!' : `Leaves ${tgt.hp - f.damage} HP · counter ≈ ${f.counter}`, x + 26, y + 52, 15, f.kills ? '#9be89b' : '#cfe6f5', 'left', 'normal');
    y += 92;
  }
  // terrain card
  if (state.hover) {
    const ch = state.map[state.hover.y][state.hover.x];
    const terr = TERRAIN[ch];
    text(ctx, `⌖ ${terr.name}`, x + 18, y + 4, 15, '#ffd94d');
    y = wrap(ctx, terr.blurb, x + 18, y + 26, w - 36, 13, '#9fc3d8', 16) + 4;
  }
  // battle log (last lines, anchored above the buttons)
  const logTop = 538;
  text(ctx, 'BATTLE LOG', x + 18, logTop, 12, '#9fc3d8');
  state.log.slice(-2).forEach((line, i) => {
    wrap(ctx, '• ' + line, x + 18, logTop + 20 + i * 21, w - 36, 12.5, '#cfe6f5', 15);
  });
  // buttons
  for (const b of state.buttons) {
    ctx.fillStyle = !b.enabled ? 'rgba(255,255,255,.08)' : b.hot ? '#c9920e' : '#1d4258';
    rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = b.enabled ? 'rgba(255,217,77,.7)' : 'rgba(255,255,255,.15)';
    ctx.lineWidth = 1.4;
    rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 15.5, b.enabled ? '#ffffff' : '#7d94a6', 'center');
  }
}

function drawFloaters(ctx, state) {
  for (const f of state.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1100);
    ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 5;
    text(ctx, f.text, f.x, f.y - f.age * 0.045, f.size || 24, f.color, 'center');
    ctx.restore();
  }
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    ctx.restore();
  }
}

export function drawBattle(ctx, state, t) {
  ctx.fillStyle = '#0a1a26';
  ctx.fillRect(0, 0, 1280, 720);
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  ctx.save();
  ctx.translate(shakeX, 0);
  // board frame
  ctx.fillStyle = '#5d4426';
  rr(ctx, LAYOUT.bx - 8, LAYOUT.by - 8, boardW + 16, boardH + 16, 10); ctx.fill();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state.map[y][x], x, y, t);
  }
  drawRanges(ctx, state, t);
  const sorted = [...state.units].filter((u) => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u, t, { selected: state.selected === u, dimDone: state.phase === 'hero' });
  drawFloaters(ctx, state);
  ctx.restore();
  drawTopBar(ctx, state);
  drawPanel(ctx, state);
  // objective ribbon under the board
  text(ctx, `Objective: ${MISSIONS[state.mission].goal}`, 24, 700, 15, '#cfe6f5', 'left', 'normal');
  const foesLeft = state.units.filter((u) => !u.dead && u.side === 'foe').length;
  const heroesLeft = state.units.filter((u) => !u.dead && u.side === 'hero').length;
  text(ctx, `Heroes ${heroesLeft}  ·  Foes ${foesLeft}`, 888, 700, 15, '#ffd94d', 'right');
  if (state.banner && state.bannerAge < 1500) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1500 - state.bannerAge) / 400);
    ctx.fillStyle = 'rgba(8,20,32,.82)';
    rr(ctx, 240, 330, 560, 74, 14); ctx.fill();
    ctx.strokeStyle = '#f2b544'; ctx.lineWidth = 2;
    rr(ctx, 240, 330, 560, 74, 14); ctx.stroke();
    text(ctx, state.banner, 520, 368, 34, '#ffd94d', 'center');
    ctx.restore();
  }
}

export function drawCampaign(ctx, state, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#14324a'); grad.addColorStop(1, '#081826');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, '⚜ TIDEGLASS BANNER', 640, 66, 52, '#ffd94d', 'center');
  text(ctx, 'A turn-based tactics campaign on the drowning salt flats', 640, 108, 20, '#cfe6f5', 'center', 'normal');
  // parchment map
  ctx.fillStyle = '#e6d7b4';
  rr(ctx, 90, 150, 760, 430, 16); ctx.fill();
  ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 3;
  rr(ctx, 90, 150, 760, 430, 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(46,127,168,.75)'; ctx.lineWidth = 26; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(430, 168); ctx.bezierCurveTo(520, 280, 380, 380, 500, 562); ctx.stroke();
  ctx.fillStyle = 'rgba(127,174,90,.55)';
  for (const [x, y, r] of [[200, 240, 70], [700, 220, 80], [240, 480, 85], [720, 500, 70]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(210, 470); ctx.quadraticCurveTo(420, 330, 560, 390);
  ctx.quadraticCurveTo(680, 440, 730, 250); ctx.stroke();
  ctx.setLineDash([]);
  const nodes = [[210, 470], [560, 390], [730, 250]];
  MISSIONS.forEach((m, i) => {
    const [nx, ny] = nodes[i];
    const unlocked = i <= state.unlocked;
    const done = i < state.unlocked || state.cleared.includes(i);
    ctx.fillStyle = done ? '#2f7d32' : unlocked ? '#c9920e' : '#8d8578';
    ctx.beginPath(); ctx.arc(nx, ny, 34 + Math.sin(t / 350 + i) * (unlocked && !done ? 3 : 0), 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, done ? '✓' : String(i + 1), nx, ny + 1, 30, '#ffffff', 'center');
    ctx.fillStyle = 'rgba(20,32,46,.88)';
    rr(ctx, nx - 105, ny + 44, 210, 30, 8); ctx.fill();
    text(ctx, m.name, nx, ny + 60, 15, '#ffd94d', 'center');
  });
  text(ctx, 'Click a mission to deploy your banner', 470, 616, 18, '#cfe6f5', 'center', 'normal');
  text(ctx, 'Move on blue · strike on red · forest and hills are cover · shrines heal', 470, 646, 15, '#9fc3d8', 'center', 'normal');
  // roster cards
  text(ctx, 'YOUR BANNER', 1040, 172, 18, '#ffd94d', 'center');
  state.roster.forEach((hero, i) => {
    const c = CLASSES[hero.cls];
    const y = 196 + i * 84;
    ctx.fillStyle = 'rgba(10,24,38,.92)';
    rr(ctx, 880, y, 320, 72, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(242,181,68,.5)'; ctx.lineWidth = 1.4;
    rr(ctx, 880, y, 320, 72, 10); ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(922, y + 36, 24, 0, 7); ctx.fill();
    text(ctx, c.glyph, 922, y + 37, 24, '#14202e', 'center');
    text(ctx, `${hero.name} the ${c.title}`, 958, y + 22, 18, '#ffffff');
    text(ctx, `HP ${c.hp} · MOV ${c.move} · RNG ${c.range} · DMG ${c.dmg}`, 958, y + 46, 13.5, '#9fc3d8', 'left', 'normal');
  });
  for (const b of state.buttons) {
    ctx.fillStyle = b.hot ? '#c9920e' : '#1d4258';
    rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 16, '#ffffff', 'center');
  }
}

export function drawEnd(ctx, state, t, won) {
  drawBattle(ctx, { ...state, banner: null }, t);
  ctx.fillStyle = 'rgba(5,12,20,.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(10,24,38,.97)';
  rr(ctx, 330, 150, 620, 420, 18); ctx.fill();
  ctx.strokeStyle = won ? '#ffd94d' : '#e05252'; ctx.lineWidth = 3;
  rr(ctx, 330, 150, 620, 420, 18); ctx.stroke();
  text(ctx, won ? '⚜ VICTORY ⚜' : 'THE BANNER FALLS', 640, 216, 48, won ? '#ffd94d' : '#ff8a8a', 'center');
  text(ctx, won ? `${MISSIONS[state.mission].name} is yours. The tide retreats.` : 'The flats keep what they take. Regroup and try again.', 640, 262, 18, '#cfe6f5', 'center', 'normal');
  const rows = [
    ['Turns taken', state.turn],
    ['Foes defeated', state.stats.kills],
    ['Damage dealt', state.stats.dealt],
    ['Damage taken', state.stats.taken],
    ['Heroes standing', state.units.filter((u) => !u.dead && u.side === 'hero').length + ' / 5'],
    ['Rating', won ? (state.turn <= 6 ? '★★★ Tideglass Legend' : state.turn <= 9 ? '★★ Banner Captain' : '★ Salt Survivor') : '—'],
  ];
  rows.forEach(([label, value], i) => {
    const y = 312 + i * 36;
    text(ctx, label, 430, y, 18, '#9fc3d8', 'left', 'normal');
    text(ctx, String(value), 850, y, 19, '#ffffff', 'right');
  });
  for (const b of state.buttons) {
    ctx.fillStyle = b.hot ? '#c9920e' : '#1d4258';
    rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 16, '#ffffff', 'center');
  }
}
