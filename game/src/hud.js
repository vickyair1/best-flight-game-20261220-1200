// Solstice Isles — glass HUD that keeps the scene the hero.
// Slim translucent panels: compass ribbon up top, speed and altitude
// tapes at the edges, a mission card and archipelago minimap low in the
// corners, ring pips, a target diamond with range, and warnings that
// only appear when the aircraft is actually in trouble.

import { formatClock, compassLabel } from './missions.js';

function panel(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = 'rgba(8,20,36,0.46)';
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(170,220,255,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function text(ctx, value, x, y, size, colour = '#f2f9ff', align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

// Compass ribbon with cardinal letters and a lubber line.
export function drawCompass(ctx, state, w) {
  const cw = Math.min(460, w * 0.38);
  const x = w / 2 - cw / 2;
  panel(ctx, x, 14, cw, 40, 10);
  const headingDeg = ((state.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 6, 16, cw - 12, 36);
  ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const deg = Math.round((headingDeg + d) / 5) * 5;
    const offset = ((deg - headingDeg + 540) % 360) - 180;
    const px = w / 2 + offset * (cw / 130);
    const norm = ((deg % 360) + 360) % 360;
    if (norm % 45 === 0) {
      text(ctx, compassLabel(norm), px, 42, 17, norm % 90 === 0 ? '#ffd98a' : '#cfe9ff', 'center', 800);
    } else if (norm % 15 === 0) {
      text(ctx, String(Math.round(norm / 10) % 36), px, 42, 12, 'rgba(207,233,255,0.75)', 'center', 600);
    } else {
      ctx.fillStyle = 'rgba(207,233,255,0.5)';
      ctx.fillRect(px - 0.75, 24, 1.5, 9);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffc440';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, 14);
  ctx.lineTo(w / 2 + 7, 14);
  ctx.lineTo(w / 2, 24);
  ctx.closePath();
  ctx.fill();
  text(ctx, `${String(Math.round(headingDeg)).padStart(3, '0')}°`, w / 2, 70, 15, '#ffe9b8', 'center', 800);
}

// One vertical tape (airspeed knots or altitude feet) with a boxed value.
function drawTape(ctx, x, y, h, value, step, unitLabel, colour) {
  panel(ctx, x, y, 74, h, 10);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 3, y + 3, 68, h - 6);
  ctx.clip();
  for (let i = -4; i <= 4; i++) {
    const v = Math.round((value + i * step) / step) * step;
    if (v < 0) continue;
    const ty = y + h / 2 - i * (h / 9) - ((value % step) / step) * (h / 9);
    text(ctx, String(v), x + 46, ty + 5, 14, 'rgba(220,240,255,0.8)', 'center', 600);
    ctx.fillStyle = 'rgba(220,240,255,0.55)';
    ctx.fillRect(x + 8, ty - 1, 12, 2);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(6,14,26,0.88)';
  ctx.fillRect(x + 4, y + h / 2 - 17, 66, 34);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 4, y + h / 2 - 17, 66, 34);
  text(ctx, String(Math.round(value)), x + 37, y + h / 2 + 7, 21, colour, 'center', 900);
  text(ctx, unitLabel, x + 37, y + h - 9, 11, 'rgba(207,233,255,0.8)', 'center', 700);
}

export function drawTapes(ctx, state, w, h) {
  const tapeH = Math.min(300, h * 0.42);
  const tapeY = h / 2 - tapeH / 2;
  drawTape(ctx, 16, tapeY, tapeH, state.speed * 1.94, 20, 'KNOTS', '#7ee2a8');
  drawTape(ctx, w - 90, tapeY, tapeH, state.alt * 3.28, 200, 'FEET', '#8fd0ff');
  text(ctx, `V/S ${Math.round(state.vspeed * 197)} fpm · THR ${Math.round(state.throttle * 100)}%`, 53, tapeY + tapeH + 24, 12, 'rgba(220,240,255,0.85)', 'left', 700);
}

// Title, score, timer and ring progress pips, top-left.
export function drawScoreCard(ctx, state, theme) {
  panel(ctx, 16, 14, 252, 104, 12);
  text(ctx, 'SOLSTICE ISLES', 30, 40, 19, '#ffffff', 'left', 900);
  text(ctx, `Cargo · Rings · Landings — ${theme.label}`, 30, 59, 12, 'rgba(207,233,255,0.88)', 'left', 600);
  text(ctx, `Score ${state.sortie.score.toLocaleString('en-GB')}`, 30, 83, 16, '#ffd98a', 'left', 800);
  text(ctx, formatClock(state.elapsed), 254, 83, 16, '#f2f9ff', 'right', 800);
  for (let i = 0; i < 12; i++) {
    const px = 34 + i * 19;
    const done = i < state.sortie.ringsHit;
    const live = state.sortie.phase === 'rings' && i === state.sortie.ringIndex;
    ctx.fillStyle = done ? '#7ee2a8' : live ? '#ffc440' : 'rgba(190,220,245,0.35)';
    ctx.beginPath();
    ctx.arc(px, 102, live ? 6.4 : 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Mission card: current objective, range, combo flame and cargo state.
export function drawMissionCard(ctx, state, objective, w, h) {
  const cw = 330;
  const x = 16;
  const y = h - 118;
  panel(ctx, x, y, cw, 102, 12);
  text(ctx, 'OBJECTIVE', x + 16, y + 26, 11, 'rgba(255,217,138,0.95)', 'left', 800);
  text(ctx, objective ? objective.label : 'Sortie complete', x + 16, y + 50, 16, '#ffffff', 'left', 800);
  if (objective) {
    const dist = Math.hypot(objective.x - state.x, objective.z - state.z);
    const range = dist > 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`;
    text(ctx, `Range ${range} · Alt ${Math.round(objective.alt * 3.28)} ft`, x + 16, y + 72, 13, 'rgba(207,233,255,0.9)', 'left', 600);
  }
  const combo = state.sortie.combo;
  text(ctx, combo > 1 ? `Combo ×${combo} — keep it clean` : `Cargo delivered ${state.sortie.cargoDelivered}/4`,
    x + 16, y + 92, 13, combo > 1 ? '#ffb84d' : 'rgba(207,233,255,0.85)', 'left', 700);
}

// Archipelago minimap with islands, course, runway and the aircraft.
export function drawMinimap(ctx, state, assets, w, h) {
  const size = Math.min(190, h * 0.27);
  const x = w - size - 16;
  const y = h - size - 16;
  panel(ctx, x, y, size, size, 12);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 4, y + 4, size - 8, size - 8);
  ctx.clip();
  ctx.fillStyle = 'rgba(13,54,84,0.85)';
  ctx.fillRect(x, y, size, size);
  const scale = size / 6600;
  const toMap = (wx, wz) => ({ x: x + size / 2 + wx * scale, y: y + size / 2 + wz * scale });
  for (const isl of assets.islands) {
    const p = toMap(isl.x, isl.z);
    ctx.fillStyle = 'rgba(238,220,170,0.95)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, isl.r * scale * 0.78, isl.r * scale * 0.67, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(84,160,96,0.95)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, isl.r * scale * 0.7, isl.r * scale * 0.59, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,210,110,0.8)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  assets.rings.forEach((ring, i) => {
    const p = toMap(ring.x, ring.z);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  assets.rings.forEach((ring, i) => {
    const p = toMap(ring.x, ring.z);
    const live = state.sortie.phase === 'rings' && i === state.sortie.ringIndex;
    ctx.fillStyle = live ? '#ffc440' : 'rgba(160,230,245,0.85)';
    ctx.beginPath(); ctx.arc(p.x, p.y, live ? 4.4 : 2.6, 0, Math.PI * 2); ctx.fill();
  });
  const rwA = toMap(-260, 670);
  const rwB = toMap(-260, 1290);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(rwA.x, rwA.y); ctx.lineTo(rwB.x, rwB.y); ctx.stroke();
  const me = toMap(state.x, state.z);
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(state.heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(10,30,50,0.8)';
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6.5, 7);
  ctx.lineTo(0, 3.4);
  ctx.lineTo(-6.5, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N ↑', x + size - 14, y + 20, 12, 'rgba(255,233,184,0.95)', 'right', 800);
}

// Target diamond projected onto the objective, clamped to the screen
// edge with a range label when it sits outside the view.
export function drawTargetMarker(ctx, state, objective, project, w, h) {
  if (!objective) return;
  const p = project(objective.x, objective.alt, objective.z);
  const dist = Math.hypot(objective.x - state.x, objective.z - state.z);
  const range = dist > 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`;
  let mx = w / 2;
  let my = h * 0.3;
  if (p) {
    mx = Math.max(70, Math.min(w - 70, p.x));
    my = Math.max(90, Math.min(h - 150, p.y));
  }
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = '#ffc440';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(-11, -11, 22, 22);
  ctx.restore();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(mx, my, 2.6, 0, Math.PI * 2); ctx.fill();
  text(ctx, range, mx, my + 34, 13, '#ffe9b8', 'center', 800);
}

// Centre banner for ring hits, cargo scores and landing grades.
export function drawBanner(ctx, state, w, h) {
  if (!state.banner || state.time > state.bannerUntil) return;
  const remain = state.bannerUntil - state.time;
  ctx.save();
  ctx.globalAlpha = Math.min(1, remain / 0.5);
  text(ctx, state.banner, w / 2, h * 0.21, 34, '#ffffff', 'center', 900);
  if (state.bannerSub) text(ctx, state.bannerSub, w / 2, h * 0.21 + 34, 17, '#ffd98a', 'center', 700);
  ctx.restore();
}

// Warnings that earn their place: stall, pull-up, gear, overspeed, storm.
export function drawWarnings(ctx, state, weather, w, h) {
  const warnings = [];
  if (state.stallWarn) warnings.push(['STALL', '#ff6a5e']);
  if (state.pullUpWarn) warnings.push(['PULL UP', '#ff6a5e']);
  if (state.gearWarn) warnings.push(['GEAR', '#ffb84d']);
  if (state.speed > 118) warnings.push(['OVERSPEED', '#ffb84d']);
  if (weather && weather.rain > 0.35) warnings.push(['STORM CELL', '#8fd0ff']);
  warnings.forEach(([label, colour], i) => {
    const x = w / 2 - 62;
    const y = h * 0.62 + i * 40;
    if (Math.sin(state.time * 7) > -0.35) {
      ctx.fillStyle = 'rgba(20,10,10,0.55)';
      ctx.fillRect(x, y, 124, 32);
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x, y, 124, 32);
      text(ctx, label, w / 2, y + 22, 16, colour, 'center', 900);
    }
  });
}

// Keyboard help overlay, toggled with H from anywhere in flight.
let helpOpen = false;
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (event) => {
    if (!event.repeat && event.key.toLowerCase() === 'h') helpOpen = !helpOpen;
  });
}

export function drawControlsHint(ctx, w, h) {
  text(ctx, 'Mouse/arrows steer · W/S throttle · B cargo · C camera · T sky · G gear · F flaps',
    w / 2, h - 12, 12, 'rgba(230,244,255,0.62)', 'center', 600);
  text(ctx, helpOpen ? 'H close help' : 'H help', w - 16, h - 12, 12, 'rgba(255,217,138,0.85)', 'right', 700);
  if (!helpOpen) return;
  const helpRows = [
    ['Steer', 'Mouse or arrow keys'],
    ['Throttle', 'W / S'],
    ['Cargo drop', 'B'],
    ['Camera', 'C — chase / cockpit'],
    ['Sky / time of day', 'T'],
    ['Landing gear', 'G'],
    ['Flaps', 'F'],
    ['Air brake', 'Space'],
    ['Pause / resume', 'P or Esc'],
    ['Restart sortie', 'R'],
    ['Sound on / off', 'M'],
    ['Difficulty (menu)', 'Q'],
  ];
  const helpW = Math.min(500, w * 0.9);
  const helpH = 92 + helpRows.length * 27;
  const helpX = w / 2 - helpW / 2;
  const helpY = Math.max(84, h / 2 - helpH / 2);
  panel(ctx, helpX, helpY, helpW, helpH, 16);
  text(ctx, 'KEYBOARD HELP', w / 2, helpY + 40, 22, '#ffffff', 'center', 900);
  helpRows.forEach(([action, keys], i) => {
    const rowY = helpY + 76 + i * 27;
    text(ctx, action, helpX + 36, rowY, 15, 'rgba(220,240,255,0.9)', 'left', 600);
    text(ctx, keys, helpX + helpW - 36, rowY, 15, '#ffd98a', 'right', 800);
  });
  text(ctx, 'Press H to close', w / 2, helpY + helpH - 18, 13, 'rgba(207,233,255,0.85)', 'center', 700);
}

// Start / pause / finish overlays with the full sortie brief.
export function drawOverlay(ctx, state, summary, w, h) {
  ctx.fillStyle = 'rgba(6,16,32,0.52)';
  ctx.fillRect(0, 0, w, h);
  const cw = Math.min(640, w * 0.86);
  const ch = Math.min(470, h * 0.8);
  const x = w / 2 - cw / 2;
  const y = h / 2 - ch / 2;
  panel(ctx, x, y, cw, ch, 18);
  if (state.mode === 'menu') {
    text(ctx, 'SOLSTICE ISLES', w / 2, y + 64, 42, '#ffffff', 'center', 900);
    text(ctx, 'Cargo · Rings · Landings over a seven-island archipelago', w / 2, y + 94, 16, '#ffd98a', 'center', 700);
    const lines = [
      'Thread 12 golden rings from the harbour to the Final Gate,',
      'drop 4 cargo crates onto island pads (B), then grease the',
      'landing on Runway 36. Skirt the storm cell — or punch through',
      'it for bonus points. Four skies: press T any time.',
      '',
      'Mouse or arrows steer · W/S throttle · C cockpit · G gear',
      'F flaps · Space air brake · P pause · M sound · Q difficulty',
    ];
    lines.forEach((line, i) => text(ctx, line, w / 2, y + 138 + i * 27, 16, 'rgba(230,244,255,0.94)', 'center', 600));
    text(ctx, `Difficulty: ${state.sortie.difficulty.label}  (Q to change)`, w / 2, y + ch - 86, 16, '#8fd0ff', 'center', 800);
    text(ctx, 'Press Enter or click to fly', w / 2, y + ch - 44, 21, '#7ee2a8', 'center', 900);
  } else if (state.mode === 'paused') {
    text(ctx, 'PAUSED', w / 2, y + 90, 38, '#ffffff', 'center', 900);
    text(ctx, 'P or Esc to resume · R to restart the sortie', w / 2, y + 140, 17, 'rgba(230,244,255,0.92)', 'center', 600);
  } else if (state.mode === 'finished' && summary) {
    text(ctx, 'SORTIE COMPLETE', w / 2, y + 64, 36, '#ffffff', 'center', 900);
    const rows = [
      ['Rings threaded', summary.rings],
      ['Centre hits', String(summary.centreHits)],
      ['Cargo on pad', summary.cargo],
      ['Best combo', `×${summary.bestCombo}`],
      ['Landing', summary.landing],
      ['Time bonus', `+${summary.timeBonus}`],
      ['Storm bonus', `+${summary.stormBonus}`],
    ];
    rows.forEach(([label, value], i) => {
      text(ctx, label, x + 70, y + 122 + i * 34, 17, 'rgba(220,240,255,0.9)', 'left', 600);
      text(ctx, value, x + cw - 70, y + 122 + i * 34, 17, '#ffd98a', 'right', 800);
    });
    text(ctx, `TOTAL  ${summary.total.toLocaleString('en-GB')}`, w / 2, y + ch - 76, 28, '#7ee2a8', 'center', 900);
    text(ctx, 'Press R to fly it again', w / 2, y + ch - 38, 16, 'rgba(230,244,255,0.9)', 'center', 700);
  }
}
