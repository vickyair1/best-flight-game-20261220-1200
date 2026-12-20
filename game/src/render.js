// Solstice Isles — hand-written software 3D renderer on a 2D canvas.
// A camera-space terrain mesh (rows that stretch geometrically to the
// horizon) carries the sculpted islands and glittering sea; every prop —
// town, trees, rings, boats, balloons, turbines, the lighthouse — is a
// painter-sorted projected shape lit by the same theme sun. No WebGL, no
// library, no assets: the screenshots are this exact draw path.

import { heightAt, biomeColour, isCraterLake, WORLD, BUILDING_PALETTE, ROOF_PALETTE, weatherAt } from './world.js';
import { hash01, litColour, applyFog, rgbCss, hexRgb, paintCloud } from './sky.js';
import { RING_COURSE, CARGO_PADS } from './missions.js';

// Build a projector for one frame. Heading 0 faces north (-z); pitch is
// nose-up positive; roll banks the whole world against the aircraft.
export function makeProjector(cam, w, h) {
  const focal = h * 1.08;
  const fx = Math.sin(cam.heading);
  const fz = -Math.cos(cam.heading);
  const rx = Math.cos(cam.heading);
  const rz = Math.sin(cam.heading);
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);
  const cosR = Math.cos(-cam.roll * 0.88);
  const sinR = Math.sin(-cam.roll * 0.88);
  return function project(x, y, z) {
    const dx = x - cam.x;
    const dz = z - cam.z;
    const dy = y - cam.alt;
    const fwd = dx * fx + dz * fz;
    const right = dx * rx + dz * rz;
    const depth = fwd * cosP + dy * sinP;
    if (depth < 6) return null;
    const up = dy * cosP - fwd * sinP;
    let sx = (right / depth) * focal;
    let sy = -(up / depth) * focal;
    const ox = sx * cosR - sy * sinR;
    const oy = sx * sinR + sy * cosR;
    return { x: w / 2 + ox, y: h / 2 + oy, depth, scale: focal / depth };
  };
}

function poly(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fill();
}

// Terrain + sea mesh in camera space. Rows march to the horizon with
// growing steps; columns fan out with distance, so detail concentrates
// where the eye is and the far islands still silhouette cleanly.
export function drawTerrain(ctx, cam, theme, w, h, project, time) {
  const rows = 72;
  const cols = 66;
  const fx = Math.sin(cam.heading);
  const fz = -Math.cos(cam.heading);
  const rx = Math.cos(cam.heading);
  const rz = Math.sin(cam.heading);
  const distances = [];
  for (let i = 0; i < rows; i++) distances.push(26 * Math.pow(1.085, i));
  const grid = [];
  for (let i = 0; i < rows; i++) {
    const d = distances[i];
    const row = [];
    for (let j = 0; j <= cols; j++) {
      const t = (j / cols - 0.5) * 2.35;
      const lat = t * d;
      const x = cam.x + fx * d + rx * lat;
      const z = cam.z + fz * d + rz * lat;
      const ground = heightAt(x, z);
      row.push({ x, z, ground, d, p: project(x, Math.max(ground, 0), z) });
    }
    grid.push(row);
  }
  const seaDeep = hexRgb(theme.seaDeep);
  const seaShallow = hexRgb(theme.seaShallow);
  const glitter = hexRgb(theme.glitter);
  let sunRel = theme.sunAz - cam.heading;
  while (sunRel > Math.PI) sunRel -= Math.PI * 2;
  while (sunRel < -Math.PI) sunRel += Math.PI * 2;

  for (let i = rows - 2; i >= 0; i--) {
    for (let j = 0; j < cols; j++) {
      const a = grid[i][j];
      const b = grid[i][j + 1];
      const c = grid[i + 1][j + 1];
      const d2 = grid[i + 1][j];
      if (!a.p || !b.p || !c.p || !d2.p) continue;
      const midH = (a.ground + b.ground + c.ground + d2.ground) / 4;
      const midX = (a.x + c.x) / 2;
      const midZ = (a.z + c.z) / 2;
      let colour;
      if (midH < 1.6 && !isCraterLake(midX, midZ)) {
        // Sea: depth tint plus a sun-glitter column that sparkles by cell.
        const depthMix = 0.3 + Math.max(0, Math.min(1, (midH + 24) / 26)) * 0.45;
        colour = [
          Math.round(seaDeep[0] + (seaShallow[0] - seaDeep[0]) * depthMix),
          Math.round(seaDeep[1] + (seaShallow[1] - seaDeep[1]) * depthMix),
          Math.round(seaDeep[2] + (seaShallow[2] - seaDeep[2]) * depthMix),
        ];
        const cellLat = (j / cols - 0.5) * 2.35;
        const glitterBand = Math.exp(-Math.pow((cellLat - Math.tan(sunRel) * 0.9) * 2.6, 2));
        const sparkle = hash01(Math.floor(midX / 46) * 131 + Math.floor(midZ / 46) * 57 + Math.floor(time * 2));
        if (sparkle > 0.87 && glitterBand > 0.12) {
          const g = glitterBand * (sparkle - 0.87) * 3.2;
          colour = colour.map((v, k) => Math.min(255, Math.round(v + (glitter[k] - v) * Math.min(0.85, g))));
        }
        colour = litColour(colour, theme, 0, 0, 1.02);
      } else if (isCraterLake(midX, midZ)) {
        colour = litColour([64, 168, 190], theme, 0, 0, 1.05);
      } else {
        const slopeMag = Math.min(1.4, Math.abs(c.ground - a.ground) / Math.max(30, c.d - a.d)
          + Math.abs(b.ground - a.ground) / Math.max(30, a.d * 0.04)) * 0.52;
        const base = biomeColour(midX, midZ, midH, slopeMag);
        const tiltX = (b.ground - a.ground) / Math.max(40, a.d * 0.045);
        const tiltZ = (d2.ground - a.ground) / Math.max(40, d2.d - a.d);
        colour = litColour(base, theme, tiltX * rx + tiltZ * fx, tiltX * rz + tiltZ * fz);
      }
      colour = applyFog(colour, theme, a.d);
      poly(ctx, [a.p, b.p, c.p, d2.p], rgbCss(colour));
    }
  }
}

function drawRunway(ctx, cam, theme, project, time) {
  const rw = WORLD.runway;
  const hw = rw.width / 2;
  const hl = rw.length / 2;
  const corners = [
    project(rw.x - hw, rw.elevation + 0.4, rw.z - hl),
    project(rw.x + hw, rw.elevation + 0.4, rw.z - hl),
    project(rw.x + hw, rw.elevation + 0.4, rw.z + hl),
    project(rw.x - hw, rw.elevation + 0.4, rw.z + hl),
  ];
  if (corners.some((p) => !p)) return;
  poly(ctx, corners, rgbCss(applyFog([52, 56, 64], theme, corners[0].depth)));
  // Apron and taxiway slabs.
  const apron = [
    project(rw.x + hw, rw.elevation + 0.3, rw.z + 60),
    project(rw.x + hw + 130, rw.elevation + 0.3, rw.z + 60),
    project(rw.x + hw + 130, rw.elevation + 0.3, rw.z + 210),
    project(rw.x + hw, rw.elevation + 0.3, rw.z + 210),
  ];
  if (apron.every(Boolean)) poly(ctx, apron, rgbCss(applyFog([86, 90, 96], theme, apron[0].depth)));
  // Centreline dashes, threshold bars and touchdown marks.
  ctx.fillStyle = 'rgba(250,250,246,0.92)';
  for (let i = 0; i < 12; i++) {
    const z0 = rw.z - hl + 40 + i * 46;
    const p1 = project(rw.x - 1.6, rw.elevation + 0.7, z0);
    const p2 = project(rw.x + 1.6, rw.elevation + 0.7, z0);
    const p3 = project(rw.x + 1.6, rw.elevation + 0.7, z0 + 24);
    const p4 = project(rw.x - 1.6, rw.elevation + 0.7, z0 + 24);
    if (p1 && p2 && p3 && p4) poly(ctx, [p1, p2, p3, p4], 'rgba(250,250,246,0.9)');
  }
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const x = rw.x + i * 5.4;
    const p1 = project(x - 1.5, rw.elevation + 0.7, rw.z + hl - 46);
    const p2 = project(x + 1.5, rw.elevation + 0.7, rw.z + hl - 46);
    const p3 = project(x + 1.5, rw.elevation + 0.7, rw.z + hl - 14);
    const p4 = project(x - 1.5, rw.elevation + 0.7, rw.z + hl - 14);
    if (p1 && p2 && p3 && p4) poly(ctx, [p1, p2, p3, p4], 'rgba(250,250,246,0.95)');
  }
  // Painted runway number, foreshortened by its own projection scale.
  const num = project(rw.x, rw.elevation + 0.8, rw.z + hl - 86);
  if (num && num.scale > 0.12) {
    ctx.save();
    ctx.translate(num.x, num.y);
    ctx.rotate(-cam.roll * 0.88);
    ctx.scale(1, 0.42);
    ctx.font = `900 ${Math.min(90, 34 * num.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(252,252,248,0.95)';
    ctx.fillText('36', 0, 0);
    ctx.restore();
  }
  // Edge lights, threshold greens and PAPI boxes — they bloom at dusk.
  const glow = 0.35 + theme.windowLit * 0.65;
  for (let i = 0; i <= 14; i++) {
    const z = rw.z - hl + (i / 14) * rw.length;
    for (const side of [-1, 1]) {
      const p = project(rw.x + side * (hw + 3), rw.elevation + 1.6, z);
      if (!p) continue;
      const r = Math.max(1.1, 2.6 * p.scale);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
      g.addColorStop(0, `rgba(255,240,190,${glow})`);
      g.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 0; i < 4; i++) {
    const p = project(rw.x - hw - 14 - i * 7, rw.elevation + 2, rw.z + hl - 120);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ff5a4e' : '#ffffff';
    const s = Math.max(2, 5 * p.scale);
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 0.7);
  }
  // Approach strobes marching toward the threshold.
  for (let i = 1; i <= 5; i++) {
    const flash = (Math.floor(time * 2.2) % 5) === (5 - i);
    const p = project(rw.x, rw.elevation + 2, rw.z + hl + i * 42);
    if (!p) continue;
    ctx.fillStyle = flash ? 'rgba(255,255,255,0.98)' : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, 3.4 * p.scale), 0, Math.PI * 2); ctx.fill();
  }
}

function drawBuilding(ctx, b, cam, theme, project) {
  const baseY = 16;
  const hw = b.w / 2;
  const hd = b.d / 2;
  const c = [
    [b.x - hw, b.z - hd], [b.x + hw, b.z - hd],
    [b.x + hw, b.z + hd], [b.x - hw, b.z + hd],
  ];
  const base = c.map(([x, z]) => project(x, baseY, z));
  const top = c.map(([x, z]) => project(x, baseY + b.h, z));
  if (base.some((p) => !p) || top.some((p) => !p)) return;
  const depth = base[0].depth;
  const wall = BUILDING_PALETTE[b.hue % BUILDING_PALETTE.length];
  const roofC = ROOF_PALETTE[b.seed % ROOF_PALETTE.length];
  // Two camera-facing walls, one sunlit and one in sky shade.
  const faces = [];
  if (cam.z > b.z) faces.push({ pts: [base[3], base[2], top[2], top[3]], shade: 0.92, seedOff: 0 });
  else faces.push({ pts: [base[1], base[0], top[0], top[1]], shade: 0.78, seedOff: 40 });
  if (cam.x > b.x) faces.push({ pts: [base[2], base[1], top[1], top[2]], shade: 1.06, seedOff: 80 });
  else faces.push({ pts: [base[0], base[3], top[3], top[0]], shade: 0.84, seedOff: 120 });
  for (const face of faces) {
    const col = applyFog(litColour(wall, theme, 0, 0, face.shade), theme, depth);
    poly(ctx, face.pts, rgbCss(col));
    // Window grid interpolated across the wall; dusk lights most of them.
    if (depth < 2100) {
      const rows = Math.max(2, Math.floor(b.h / 11));
      const colsW = Math.max(2, Math.floor(b.w / 9));
      for (let r = 0; r < rows; r++) {
        for (let q = 0; q < colsW; q++) {
          const u = (q + 0.5) / colsW;
          const v = (r + 0.5) / rows;
          const bx = face.pts[0].x + (face.pts[1].x - face.pts[0].x) * u;
          const by = face.pts[0].y + (face.pts[1].y - face.pts[0].y) * u;
          const tx = face.pts[3].x + (face.pts[2].x - face.pts[3].x) * u;
          const ty = face.pts[3].y + (face.pts[2].y - face.pts[3].y) * u;
          const wx = bx + (tx - bx) * v;
          const wy = by + (ty - by) * v;
          const lit = hash01(b.seed + face.seedOff + r * 31 + q * 7) < theme.windowLit;
          const s = Math.max(1, 3.4 * base[0].scale);
          ctx.fillStyle = lit ? 'rgba(255,214,130,0.95)' : 'rgba(38,58,84,0.75)';
          ctx.fillRect(wx - s / 2, wy - s * 0.7, s, s * 1.4);
        }
      }
    }
  }
  // Roof: flat slab with rooftop clutter, gable prism, spire or helipad.
  const roofCol = rgbCss(applyFog(litColour(roofC, theme, 0, 0, 1.05), theme, depth));
  if (b.roof === 'gable') {
    const ridgeA = project(b.x - hw, baseY + b.h + b.w * 0.34, b.z);
    const ridgeB = project(b.x + hw, baseY + b.h + b.w * 0.34, b.z);
    if (ridgeA && ridgeB) {
      poly(ctx, [top[3], top[2], ridgeB, ridgeA], roofCol);
      poly(ctx, [top[1], top[0], ridgeA, ridgeB], rgbCss(applyFog(litColour(roofC, theme, 0, 0, 0.8), theme, depth)));
    }
  } else if (b.roof === 'spire') {
    poly(ctx, top, roofCol);
    const tip = project(b.x, baseY + b.h + 44, b.z);
    if (tip) {
      poly(ctx, [top[3], top[2], tip], roofCol);
      poly(ctx, [top[2], top[1], tip], rgbCss(applyFog(litColour(roofC, theme, 0, 0, 0.82), theme, depth)));
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(tip.x, tip.y, Math.max(1.6, 3 * tip.scale), 0, Math.PI * 2); ctx.fill();
    }
  } else {
    poly(ctx, top, roofCol);
    if (b.roof === 'helipad') {
      const centre = project(b.x, baseY + b.h + 0.6, b.z);
      if (centre) {
        ctx.strokeStyle = 'rgba(255,240,200,0.9)';
        ctx.lineWidth = Math.max(1, 2 * centre.scale);
        ctx.beginPath();
        ctx.ellipse(centre.x, centre.y, 15 * centre.scale, 6 * centre.scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,240,200,0.95)';
        ctx.font = `800 ${Math.max(6, 17 * centre.scale)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('H', centre.x, centre.y + 5 * centre.scale);
      }
    } else if (depth < 1400) {
      const box = project(b.x + hw * 0.3, baseY + b.h + 4, b.z - hd * 0.2);
      if (box) {
        ctx.fillStyle = rgbCss(applyFog([150, 152, 156], theme, depth));
        const s = Math.max(2, 9 * box.scale);
        ctx.fillRect(box.x - s / 2, box.y - s / 2, s, s * 0.62);
      }
    }
  }
}

function drawTree(ctx, tree, theme, project) {
  const p = project(tree.x, tree.h, tree.z);
  if (!p) return;
  const s = tree.size * p.scale;
  if (s < 1.6) return;
  // Long sun shadow first, then trunk and layered crown.
  ctx.fillStyle = 'rgba(20,44,30,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + s * 0.55, p.y, s * 0.85, s * 0.2, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5d4630';
  ctx.lineWidth = Math.max(1, s * 0.09);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x, p.y - s * 0.42);
  ctx.stroke();
  const greens = tree.autumn ? ['#c96a2e', '#e08a3a', '#a84f24'] : ['#2e6e3e', '#3f8a4c', '#57a85a'];
  for (let i = 0; i < 3; i++) {
    const cy = p.y - s * (0.55 + i * 0.3);
    const r = s * (0.52 - i * 0.11);
    const col = applyFog(litColour(hexRgb(greens[i]), theme, 0, 0, 0.95 + i * 0.1), theme, p.depth);
    ctx.fillStyle = rgbCss(col);
    ctx.beginPath();
    ctx.arc(p.x + (hash01(tree.seed + i) - 0.5) * s * 0.2, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,240,190,0.35)';
  ctx.beginPath();
  ctx.arc(p.x - s * 0.16, p.y - s * 1.12, s * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawRing(ctx, ring, index, state, theme, project, time) {
  const p = project(ring.x, ring.alt, ring.z);
  if (!p) return;
  const isNext = state.sortie.phase === 'rings' && index === state.sortie.ringIndex;
  const done = index < state.sortie.ringIndex || state.sortie.phase !== 'rings';
  const r = ring.radius * p.scale;
  if (r < 2) return;
  // Light pillar to the ground so the course reads from miles out.
  const ground = project(ring.x, Math.max(0, heightAt(ring.x, ring.z)), ring.z);
  if (ground && isNext) {
    const grad = ctx.createLinearGradient(p.x, p.y, ground.x, ground.y);
    grad.addColorStop(0, 'rgba(255,205,92,0.34)');
    grad.addColorStop(1, 'rgba(255,205,92,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.16, p.y);
    ctx.lineTo(p.x + r * 0.16, p.y);
    ctx.lineTo(ground.x + r * 0.3, ground.y);
    ctx.lineTo(ground.x - r * 0.3, ground.y);
    ctx.closePath();
    ctx.fill();
  }
  const pulse = isNext ? 1 + Math.sin(time * 3.2) * 0.045 : 1;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-state.cam.roll * 0.88);
  ctx.scale(1, 0.94);
  ctx.lineWidth = Math.max(2, r * 0.13);
  ctx.strokeStyle = done ? 'rgba(110,230,160,0.55)'
    : isNext ? 'rgba(255,196,64,0.98)' : 'rgba(120,220,235,0.5)';
  ctx.shadowColor = isNext ? 'rgba(255,180,60,0.9)' : 'transparent';
  ctx.shadowBlur = isNext ? 26 : 0;
  ctx.beginPath();
  ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1, r * 0.035);
  ctx.strokeStyle = isNext ? 'rgba(255,246,214,0.95)' : 'rgba(230,250,255,0.5)';
  ctx.beginPath();
  ctx.arc(0, 0, r * pulse * 0.9, 0, Math.PI * 2);
  ctx.stroke();
  // Orbiting sparkle studs on the live ring.
  if (isNext) {
    for (let i = 0; i < 8; i++) {
      const a = time * 1.7 + (i / 8) * Math.PI * 2;
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * pulse, Math.sin(a) * r * pulse, Math.max(1.6, r * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,200,0.95)';
    ctx.font = `800 ${Math.max(11, r * 0.34)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(String(index + 1), 0, -r * pulse - Math.max(8, r * 0.18));
  }
  ctx.restore();
}

function drawCargoPad(ctx, pad, index, state, project, time) {
  const y = Math.max(2, heightAt(pad.x, pad.z)) + 1;
  const p = project(pad.x, y, pad.z);
  if (!p) return;
  const active = state.sortie.phase === 'cargo' && index === state.sortie.cargoIndex;
  const r = pad.radius * p.scale;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-state.cam.roll * 0.88);
  ctx.scale(1, 0.34);
  ctx.strokeStyle = active ? 'rgba(255,170,60,0.98)' : 'rgba(255,255,255,0.4)';
  ctx.lineWidth = Math.max(1.6, r * 0.07);
  for (const f of [1, 0.66, 0.34]) {
    ctx.beginPath();
    ctx.arc(0, 0, r * f * (active ? 1 + Math.sin(time * 3) * 0.04 : 1), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLighthouse(ctx, theme, project, time) {
  const lh = WORLD.lighthouse;
  const baseY = Math.max(4, heightAt(lh.x, lh.z));
  const base = project(lh.x, baseY, lh.z);
  const top = project(lh.x, baseY + lh.height, lh.z);
  if (!base || !top) return;
  const wBase = 13 * base.scale;
  const wTop = 8 * top.scale;
  for (let i = 0; i < 5; i++) {
    const t0 = i / 5;
    const t1 = (i + 1) / 5;
    const y0 = base.y + (top.y - base.y) * t0;
    const y1 = base.y + (top.y - base.y) * t1;
    const wa = wBase + (wTop - wBase) * t0;
    const wb = wBase + (wTop - wBase) * t1;
    ctx.fillStyle = i % 2 ? '#e8e2d4' : '#c8452e';
    ctx.beginPath();
    ctx.moveTo(base.x - wa / 2, y0);
    ctx.lineTo(base.x + wa / 2, y0);
    ctx.lineTo(base.x + wb / 2, y1);
    ctx.lineTo(base.x - wb / 2, y1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2c3444';
  ctx.fillRect(top.x - wTop * 0.62, top.y - 9 * top.scale, wTop * 1.24, 9 * top.scale);
  const lampGlow = 0.35 + theme.windowLit * 0.65;
  const beamAngle = time * 0.55;
  ctx.save();
  ctx.globalAlpha = lampGlow * 0.32;
  ctx.fillStyle = '#ffe9b0';
  for (const dir of [0, Math.PI]) {
    const a = beamAngle + dir;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y - 5 * top.scale);
    ctx.lineTo(top.x + Math.cos(a) * 340 * top.scale, top.y - 5 * top.scale + Math.sin(a) * 46 * top.scale - 26 * top.scale);
    ctx.lineTo(top.x + Math.cos(a) * 340 * top.scale, top.y - 5 * top.scale + Math.sin(a) * 46 * top.scale + 26 * top.scale);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const g = ctx.createRadialGradient(top.x, top.y - 5 * top.scale, 0, top.x, top.y - 5 * top.scale, 30 * top.scale);
  g.addColorStop(0, `rgba(255,240,190,${lampGlow})`);
  g.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(top.x, top.y - 5 * top.scale, 30 * top.scale, 0, Math.PI * 2); ctx.fill();
}

function drawBoat(ctx, boat, theme, project, time) {
  const p = project(boat.x, 0, boat.z);
  if (!p) return;
  const s = 26 * p.scale;
  if (s < 2) return;
  const bob = Math.sin(time * 0.9 + boat.seed) * s * 0.04;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = Math.max(1, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(p.x - s * 1.7, p.y + s * 0.24);
  ctx.quadraticCurveTo(p.x, p.y + s * 0.42, p.x + s * 1.7, p.y + s * 0.24);
  ctx.stroke();
  ctx.fillStyle = '#274b63';
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.62, p.y + bob);
  ctx.lineTo(p.x + s * 0.62, p.y + bob);
  ctx.lineTo(p.x + s * 0.4, p.y + s * 0.26 + bob);
  ctx.lineTo(p.x - s * 0.4, p.y + s * 0.26 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e8e0cc';
  ctx.lineWidth = Math.max(1, s * 0.045);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + bob);
  ctx.lineTo(p.x, p.y - s * 1.5 + bob);
  ctx.stroke();
  ctx.fillStyle = 'rgba(252,250,242,0.96)';
  ctx.beginPath();
  ctx.moveTo(p.x + s * 0.06, p.y - s * 1.46 + bob);
  ctx.lineTo(p.x + s * 0.06, p.y - s * 0.12 + bob);
  ctx.lineTo(p.x + s * 0.72, p.y - s * 0.12 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,196,110,0.92)';
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.06, p.y - s * 1.3 + bob);
  ctx.lineTo(p.x - s * 0.06, p.y - s * 0.12 + bob);
  ctx.lineTo(p.x - s * 0.5, p.y - s * 0.12 + bob);
  ctx.closePath();
  ctx.fill();
}

const BALLOON_COLOURS = [
  ['#e4572e', '#f6c453'], ['#2e86ab', '#f2f7f2'],
  ['#7b4b94', '#f6c453'], ['#2a9d6e', '#fde8c9'],
];

function drawBalloon(ctx, balloon, theme, project, time) {
  const alt = balloon.alt + Math.sin(time * 0.24 + balloon.phase) * 14;
  const x = balloon.x + Math.sin(time * 0.05 + balloon.phase) * 60;
  const p = project(x, alt, balloon.z);
  if (!p) return;
  const r = 34 * p.scale;
  if (r < 3) return;
  const [c1, c2] = BALLOON_COLOURS[balloon.hue % BALLOON_COLOURS.length];
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? c1 : c2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, Math.abs(Math.cos(a0)) * r * 0.98 + r * 0.08, r * 1.12, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.28 + 0.72 * Math.abs(Math.sin(a0));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(60,44,30,0.8)';
  ctx.lineWidth = Math.max(1, r * 0.035);
  for (const side of [-0.4, 0.4]) {
    ctx.beginPath();
    ctx.moveTo(p.x + side * r, p.y + r * 0.92);
    ctx.lineTo(p.x + side * r * 0.42, p.y + r * 1.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(p.x - r * 0.3, p.y + r * 1.5, r * 0.6, r * 0.42);
  const flame = 0.7 + Math.abs(Math.sin(time * 7 + balloon.phase)) * 0.5;
  ctx.fillStyle = `rgba(255,${150 + Math.floor(flame * 60)},60,0.9)`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + r * 1.34, r * 0.11, r * 0.2 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTurbine(ctx, turbine, theme, project, time) {
  const base = project(turbine.x, Math.max(2, turbine.h), turbine.z);
  const hub = project(turbine.x, Math.max(2, turbine.h) + 62, turbine.z);
  if (!base || !hub) return;
  ctx.strokeStyle = 'rgba(238,244,248,0.95)';
  ctx.lineWidth = Math.max(1.2, 3.4 * base.scale);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(hub.x, hub.y);
  ctx.stroke();
  const blade = 30 * hub.scale;
  ctx.lineWidth = Math.max(1, 2.2 * hub.scale);
  for (let i = 0; i < 3; i++) {
    const a = time * 1.9 + turbine.phase + (i / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(hub.x, hub.y);
    ctx.lineTo(hub.x + Math.cos(a) * blade, hub.y + Math.sin(a) * blade);
    ctx.stroke();
  }
  if (Math.sin(time * 2.4 + turbine.phase) > 0.55) {
    ctx.fillStyle = 'rgba(255,70,60,0.95)';
    ctx.beginPath(); ctx.arc(hub.x, hub.y - 4 * hub.scale, Math.max(1.4, 2.6 * hub.scale), 0, Math.PI * 2); ctx.fill();
  }
}

function drawBirdFlock(ctx, state, project, time) {
  const cx = -500 + ((time * 26) % 2400);
  const cz = -350 + Math.sin(time * 0.11) * 260;
  ctx.strokeStyle = 'rgba(30,42,60,0.75)';
  for (let i = 0; i < 9; i++) {
    const row = Math.floor((i + 1) / 2);
    const side = i === 0 ? 0 : (i % 2 ? 1 : -1);
    const p = project(cx - row * 26, 390 + Math.sin(time * 2 + i) * 3, cz + side * row * 22);
    if (!p) continue;
    const s = Math.max(2.4, 7 * p.scale);
    const flap = Math.sin(time * 9 + i * 1.3) * s * 0.55;
    ctx.lineWidth = Math.max(1, s * 0.16);
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - flap);
    ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.22, p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.22, p.x + s, p.y - flap);
    ctx.stroke();
  }
}

// The storm cell: bruised cloud deck, translucent rain shaft and, when the
// aircraft is inside it, rain streaking past the canopy.
export function drawWeatherCell(ctx, state, theme, project, time, w, h) {
  const wx = weatherAt(state.x, state.z, state.alt, time);
  const top = project(wx.centreX, 800, wx.centreZ);
  const foot = project(wx.centreX, 0, wx.centreZ);
  if (top && foot) {
    const shaftW = 560 * foot.scale;
    const grad = ctx.createLinearGradient(top.x, top.y, foot.x, foot.y);
    grad.addColorStop(0, 'rgba(70,84,112,0.34)');
    grad.addColorStop(1, 'rgba(120,140,170,0.08)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(top.x - shaftW * 0.72, top.y);
    ctx.lineTo(top.x + shaftW * 0.72, top.y);
    ctx.lineTo(foot.x + shaftW, foot.y);
    ctx.lineTo(foot.x - shaftW, foot.y);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      paintCloud(ctx, top.x + (hash01(i * 7 + 3) - 0.5) * shaftW * 1.5,
        top.y + (hash01(i * 11) - 0.5) * 60 * top.scale,
        130 * top.scale, { cloudTop: '#6d7b96', cloudBase: '#39445e' }, 77000 + i * 131, 0.96);
    }
  }
  if (wx.rain > 0.12) {
    ctx.strokeStyle = `rgba(210,230,250,${0.16 + wx.rain * 0.4})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx2 = hash01(i * 3 + Math.floor(time * 14)) * w;
      const ry2 = hash01(i * 7 + Math.floor(time * 14)) * h;
      ctx.moveTo(rx2, ry2);
      ctx.lineTo(rx2 - 9 - state.roll * 26, ry2 + 26);
    }
    ctx.stroke();
  }
  return wx;
}

// A dropped cargo crate under its parachute, swinging as it descends.
export function drawCargoCrate(ctx, crate, project, time) {
  const p = project(crate.x, crate.alt, crate.z);
  if (!p) return;
  const s = Math.max(2, 9 * p.scale);
  const sway = Math.sin(time * 1.8 + crate.seed) * s * 0.5;
  ctx.fillStyle = 'rgba(255,138,60,0.96)';
  ctx.beginPath();
  ctx.arc(p.x + sway, p.y - s * 2.1, s * 1.7, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,50,34,0.85)';
  ctx.lineWidth = Math.max(1, s * 0.12);
  for (const side of [-1.5, -0.5, 0.5, 1.5]) {
    ctx.beginPath();
    ctx.moveTo(p.x + sway + side * s, p.y - s * 2.05);
    ctx.lineTo(p.x + sway, p.y - s * 0.4);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(p.x + sway - s * 0.62, p.y - s * 0.4, s * 1.24, s * 1.05);
  ctx.strokeStyle = '#5d4023';
  ctx.strokeRect(p.x + sway - s * 0.62, p.y - s * 0.4, s * 1.24, s * 1.05);
  ctx.beginPath();
  ctx.moveTo(p.x + sway - s * 0.62, p.y - s * 0.4);
  ctx.lineTo(p.x + sway + s * 0.62, p.y + s * 0.65);
  ctx.moveTo(p.x + sway + s * 0.62, p.y - s * 0.4);
  ctx.lineTo(p.x + sway - s * 0.62, p.y + s * 0.65);
  ctx.stroke();
}

// Whole world pass: terrain, then every prop painter-sorted far to near.
export function drawWorld(ctx, state, theme, assets, w, h, time) {
  const project = makeProjector(state.cam, w, h);
  drawTerrain(ctx, state.cam, theme, w, h, project, time);
  const drawables = [];
  const push = (x, z, fn) => {
    const dx = x - state.cam.x;
    const dz = z - state.cam.z;
    drawables.push({ dist: dx * dx + dz * dz, fn });
  };
  push(WORLD.runway.x, WORLD.runway.z, () => drawRunway(ctx, state.cam, theme, project, time));
  for (const b of assets.buildings) push(b.x, b.z, () => drawBuilding(ctx, b, state.cam, theme, project));
  for (const t of assets.trees) push(t.x, t.z, () => drawTree(ctx, t, theme, project));
  RING_COURSE.forEach((ring, i) => push(ring.x, ring.z, () => drawRing(ctx, ring, i, state, theme, project, time)));
  CARGO_PADS.forEach((pad, i) => push(pad.x, pad.z, () => drawCargoPad(ctx, pad, i, state, project, time)));
  push(WORLD.lighthouse.x, WORLD.lighthouse.z, () => drawLighthouse(ctx, theme, project, time));
  for (const boat of assets.boats) push(boat.x, boat.z, () => drawBoat(ctx, boat, theme, project, time));
  for (const balloon of assets.balloons) push(balloon.x, balloon.z, () => drawBalloon(ctx, balloon, theme, project, time));
  for (const turbine of assets.turbines) push(turbine.x, turbine.z, () => drawTurbine(ctx, turbine, theme, project, time));
  for (const cloud of assets.clouds) {
    const cx = cloud.x + ((time * cloud.drift) % 900);
    push(cx, cloud.z, () => {
      const p = project(cx, cloud.alt, cloud.z);
      if (!p) return;
      const s = cloud.size * p.scale;
      if (s > 6 && s < 200 && p.depth > 950 && p.x > -s * 3 && p.x < w + s * 3 && p.y > -s * 2 && p.y < h + s) {
        paintCloud(ctx, p.x, p.y, s, theme, cloud.seed, 0.92);
      }
    });
  }
  for (const crate of state.crates) push(crate.x, crate.z, () => drawCargoCrate(ctx, crate, project, time));
  drawables.sort((a, b) => b.dist - a.dist);
  for (const d of drawables) d.fn();
  drawBirdFlock(ctx, state, project, time);
  const wx = drawWeatherCell(ctx, state, theme, project, time, w, h);
  return { project, weather: wx };
}
