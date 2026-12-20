// Solstice Isles — sky, sun, weather light and final colour grade.
// Four authored times of day relight every surface in the game: the theme
// object below is the single source the terrain, sea, town, aircraft and
// cockpit all read, so one key press (T) or the slow auto day-cycle turns
// golden hour into noon, dusk and dawn without any asset ever loading.

export const THEMES = [
  {
    id: 'golden', label: 'Golden hour',
    skyTop: '#2e5f9e', skyMid: '#7fb2dd', skyLow: '#f7c873', horizon: '#ffd9a0',
    sunAz: -0.62, sunEl: 0.16, sunCore: '#fff3cf', sunHalo: 'rgba(255,183,92,0.55)',
    fog: [242, 208, 168], fogNear: 2600, fogFar: 7200,
    ambient: [0.46, 0.52, 0.66], sunlight: [1.25, 0.92, 0.62],
    seaDeep: '#14506e', seaShallow: '#2e8aa5', glitter: '#ffe9b8',
    cloudTop: '#fffaf0', cloudBase: '#e8c39a', windowLit: 0.55, stars: 0,
    grade: 'rgba(255,166,66,0.10)', vignette: 0.34,
  },
  {
    id: 'noon', label: 'High noon',
    skyTop: '#1d6fd1', skyMid: '#5aa9e8', skyLow: '#bfe6f7', horizon: '#dff4fb',
    sunAz: 0.35, sunEl: 0.85, sunCore: '#ffffff', sunHalo: 'rgba(255,250,214,0.45)',
    fog: [205, 233, 248], fogNear: 3400, fogFar: 9000,
    ambient: [0.55, 0.62, 0.72], sunlight: [1.18, 1.14, 1.05],
    seaDeep: '#0d5d86', seaShallow: '#27b3b8', glitter: '#ffffff',
    cloudTop: '#ffffff', cloudBase: '#b9d2e4', windowLit: 0.06, stars: 0,
    grade: 'rgba(70,160,255,0.05)', vignette: 0.22,
  },
  {
    id: 'dusk', label: 'Blue-hour dusk',
    skyTop: '#17264f', skyMid: '#3d4a7d', skyLow: '#c96f4a', horizon: '#f2a65e',
    sunAz: -0.95, sunEl: 0.045, sunCore: '#ffd9a8', sunHalo: 'rgba(255,122,66,0.6)',
    fog: [96, 84, 118], fogNear: 2000, fogFar: 6400,
    ambient: [0.30, 0.34, 0.52], sunlight: [0.95, 0.58, 0.42],
    seaDeep: '#122f52', seaShallow: '#1f5d78', glitter: '#ffb877',
    cloudTop: '#a294b8', cloudBase: '#5d5178', windowLit: 0.96, stars: 0.85,
    grade: 'rgba(58,48,128,0.14)', vignette: 0.46,
  },
  {
    id: 'dawn', label: 'Dawn patrol',
    skyTop: '#3a5a94', skyMid: '#8aa8cf', skyLow: '#f6c9a8', horizon: '#ffe3c2',
    sunAz: 0.78, sunEl: 0.11, sunCore: '#fff0d8', sunHalo: 'rgba(255,190,130,0.5)',
    fog: [228, 208, 192], fogNear: 2400, fogFar: 7000,
    ambient: [0.44, 0.50, 0.64], sunlight: [1.16, 0.86, 0.64],
    seaDeep: '#1a5578', seaShallow: '#3d97ad', glitter: '#ffe4ba',
    cloudTop: '#fff1e2', cloudBase: '#c8a58e', windowLit: 0.42, stars: 0.12,
    grade: 'rgba(255,150,110,0.08)', vignette: 0.3,
  },
];

export function themeByIndex(i) {
  return THEMES[((i % THEMES.length) + THEMES.length) % THEMES.length];
}

// Deterministic hash so clouds, stars and glitter never flicker between
// frames and the screenshot scenes render identically on every machine.
export function hash01(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function mixRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function rgbCss(c, alpha = 1) {
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

export function hexRgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

// Lambert-style tint: a base colour lit by the theme sun from one side and
// filled by sky ambient from the other. slopeX/slopeZ is the surface tilt.
export function litColour(base, theme, slopeX, slopeZ, heightShade = 1) {
  const sunX = Math.sin(theme.sunAz);
  const sunZ = -Math.cos(theme.sunAz);
  const facing = Math.max(0, Math.min(1.25, 0.72 - (slopeX * sunX + slopeZ * sunZ) * 1.6));
  const out = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const lit = base[i] * (theme.ambient[i] * 1.18 + theme.sunlight[i] * facing * 0.88);
    out[i] = Math.max(0, Math.min(255, Math.round(lit * heightShade)));
  }
  return out;
}

export function applyFog(colour, theme, distance) {
  const t = Math.max(0, Math.min(1, (distance - theme.fogNear) / (theme.fogFar - theme.fogNear)));
  return mixRgb(colour, theme.fog, t * t * 0.8);
}

// Paint the sky dome: vertical gradient, sun disc with halo, anamorphic
// streak, lens ghosts, stars at dusk and a band of high cirrus.
export function paintSky(ctx, w, h, theme, heading, pitch, roll, time) {
  const horizonY = h * 0.52 + pitch * h * 0.62;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(h, horizonY + 40));
  grad.addColorStop(0, theme.skyTop);
  grad.addColorStop(0.42, theme.skyMid);
  grad.addColorStop(0.72, theme.skyLow);
  grad.addColorStop(1, theme.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-roll * 0.85);
  ctx.translate(-w / 2, -h / 2);

  if (theme.stars > 0) {
    for (let i = 0; i < 170; i++) {
      const sx = hash01(i * 3 + 1) * w * 1.3 - w * 0.15;
      const sy = hash01(i * 7 + 2) * h * 0.52;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.7 + i));
      ctx.fillStyle = `rgba(255,252,240,${(theme.stars * tw * (1 - sy / (h * 0.6))).toFixed(3)})`;
      const r = hash01(i * 11) > 0.92 ? 1.8 : 1.05;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sun position from its azimuth relative to the nose.
  let rel = theme.sunAz - heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const sunX = w / 2 + Math.tan(rel) * w * 0.62;
  const sunY = horizonY - theme.sunEl * h * 0.95;
  if (Math.abs(rel) < 1.35) {
    const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.62);
    halo.addColorStop(0, theme.sunHalo);
    halo.addColorStop(0.25, 'rgba(255,190,110,0.22)');
    halo.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - h * 0.62, sunY - h * 0.62, h * 1.24, h * 1.24);
    // Anamorphic streak.
    const streak = ctx.createLinearGradient(sunX - w * 0.34, sunY, sunX + w * 0.34, sunY);
    streak.addColorStop(0, 'rgba(255,220,170,0)');
    streak.addColorStop(0.5, 'rgba(255,236,200,0.5)');
    streak.addColorStop(1, 'rgba(255,220,170,0)');
    ctx.fillStyle = streak;
    ctx.fillRect(sunX - w * 0.34, sunY - 2, w * 0.68, 4);
    ctx.fillStyle = theme.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.max(13, h * 0.032), 0, Math.PI * 2);
    ctx.fill();
    // Lens ghosts marching away from frame centre.
    for (let i = 1; i <= 3; i++) {
      const gx = sunX + (w / 2 - sunX) * i * 0.34;
      const gy = sunY + (h / 2 - sunY) * i * 0.34;
      ctx.strokeStyle = `rgba(190,225,255,${0.16 - i * 0.035})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, 12 + i * 13, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // High cirrus bands, parallaxed slowly against heading.
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 7; i++) {
    const cy = h * (0.06 + i * 0.055) + pitch * h * 0.5;
    const cx = ((hash01(i * 13) * w * 1.6 - heading * 130) % (w * 1.6) + w * 1.6) % (w * 1.6) - w * 0.3;
    const cw = w * (0.24 + hash01(i * 17) * 0.3);
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, cw);
    cg.addColorStop(0, theme.cloudTop);
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.16);
    ctx.translate(-cx, -cy);
    ctx.beginPath();
    ctx.arc(cx, cy, cw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  return { horizonY, sunX, sunY, sunRel: rel };
}

// One billboard cumulus: stacked shaded puffs with a sunlit crown and a
// flat-ish base, drawn at a projected position and scale.
export function paintCloud(ctx, x, y, scale, theme, seed, alpha = 0.94) {
  const puffs = 7;
  ctx.save();
  ctx.globalAlpha = alpha * 0.82;
  for (let i = 0; i < puffs; i++) {
    const t = i / (puffs - 1);
    const px = x + (t - 0.5) * scale * 2.5 + (hash01(seed + i) - 0.5) * scale * 0.4;
    const py = y - Math.sin(t * Math.PI) * scale * 0.52 + (hash01(seed + i * 3) - 0.5) * scale * 0.22;
    const pr = scale * (0.42 + Math.sin(t * Math.PI) * 0.5) * (0.8 + hash01(seed + i * 5) * 0.45);
    const g = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.45, pr * 0.1, px, py, pr);
    g.addColorStop(0, theme.cloudTop);
    g.addColorStop(0.62, theme.cloudTop);
    g.addColorStop(1, theme.cloudBase);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Final grade: warm/cool wash plus a soft vignette that keeps the eye on
// the aircraft and the objective marker.
export function paintGrade(ctx, w, h, theme) {
  ctx.fillStyle = theme.grade;
  ctx.fillRect(0, 0, w, h);
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.98);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, `rgba(6,10,24,${theme.vignette})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}
