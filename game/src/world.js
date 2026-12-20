// Solstice Isles — the archipelago itself.
// Terrain is an analytic height field: a chain of volcanic islands, each a
// stack of gaussian peaks with ridged noise, flattened where the harbour
// town and Runway 36 sit. Because height is a pure function, collision,
// the minimap, the EFIS synthetic vision and the renderer all agree about
// where the ground is, with no heightmap asset to load.

import { hash01 } from './sky.js';

export const WORLD = {
  seaLevel: 0,
  runway: { x: -260, z: 980, heading: 0, length: 620, width: 46, elevation: 14 },
  town: { x: 420, z: 760, radius: 430 },
  harbour: { x: 760, z: 1080 },
  lighthouse: { x: 980, z: 420, height: 64 },
  craterLake: { x: -980, z: -1180, radius: 190, elevation: 238 },
};

// name, centre, radius, peak height — the seven named islands of the tour.
export const ISLANDS = [
  { name: 'Solstice Prime', x: 0, z: 500, r: 1500, peak: 210 },
  { name: 'Mount Vesper', x: -1050, z: -1250, r: 1150, peak: 470 },
  { name: 'Coral Peak', x: 1550, z: -650, r: 950, peak: 300 },
  { name: 'Ember Isle', x: -1750, z: 250, r: 800, peak: 260 },
  { name: 'Tern Rock', x: 650, z: -1750, r: 720, peak: 190 },
  { name: 'Saffron Cay', x: 2100, z: 900, r: 850, peak: 175 },
  { name: 'Mistral Holm', x: -650, z: 2150, r: 900, peak: 230 },
];

function ridgeNoise(x, z) {
  const a = Math.sin(x * 0.0042 + Math.sin(z * 0.0031) * 2.1);
  const b = Math.sin(z * 0.0053 + Math.sin(x * 0.0027) * 1.7);
  const c = Math.sin((x + z) * 0.0019);
  return (a * 0.45 + b * 0.35 + c * 0.2);
}

function smoothstep(a, b, t) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// Ground elevation in metres at any world point. Negative is seabed.
export function heightAt(x, z) {
  let h = -26;
  for (const isl of ISLANDS) {
    const dx = x - isl.x;
    const dz = z - isl.z;
    const d2 = (dx * dx + dz * dz) / (isl.r * isl.r);
    if (d2 > 2.6) continue;
    const dome = Math.exp(-d2 * 1.55);
    const shoulder = Math.exp(-d2 * 4.2) * 0.55;
    const ridges = 1 + ridgeNoise(x, z) * 0.34 * Math.min(1, dome * 2.2);
    h = Math.max(h, -18 + isl.peak * (dome * 0.78 + shoulder) * ridges);
  }
  // Crater lake: a bowl carved into Mount Vesper's shoulder.
  const cl = WORLD.craterLake;
  const cd = Math.hypot(x - cl.x, z - cl.z);
  if (cd < cl.radius * 1.7) {
    const bowl = smoothstep(cl.radius * 1.7, cl.radius * 0.55, cd);
    h = h * (1 - bowl) + (cl.elevation - 14) * bowl;
  }
  // Flatten the town bench and the runway strip so buildings and the
  // landing surface sit on honest, level ground.
  const td = Math.hypot(x - WORLD.town.x, z - WORLD.town.z);
  const townFlat = smoothstep(WORLD.town.radius * 1.25, WORLD.town.radius * 0.55, td);
  h = h * (1 - townFlat * 0.92) + 16 * townFlat * 0.92;
  const rw = WORLD.runway;
  const along = Math.abs(z - rw.z);
  const across = Math.abs(x - rw.x);
  const strip = smoothstep(rw.length * 0.72, rw.length * 0.5, along)
    * smoothstep(rw.width * 3.4, rw.width * 1.15, across);
  h = h * (1 - strip) + rw.elevation * strip;
  return h;
}

export function slopeAt(x, z) {
  const e = 26;
  return {
    x: (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e),
    z: (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e),
  };
}

// Biome colour by elevation, slope and a patchwork field pattern on the
// low farmland. Returns an unlit [r,g,b]; the renderer applies sun+fog.
export function biomeColour(x, z, h, slopeMag) {
  if (h < 2.5) return [238, 214, 160];                       // foam-edged sand
  if (h > 392) return [246, 249, 252];                       // snow cap
  if (h > 322) return [176, 166, 166];                       // bare summit rock
  if (slopeMag > 0.92) return [132, 114, 100];                // strata cliff
  if (slopeMag > 0.68) return [112, 128, 90];                // scrub shoulder
  if (h < 42) {
    // Patchwork farmland: deterministic field parcels near the coast.
    const cell = Math.floor(x / 150) * 31 + Math.floor(z / 150) * 57;
    const pick = hash01(cell);
    if (pick > 0.78) return [196, 168, 84];                  // wheat
    if (pick > 0.6) return [128, 172, 74];                   // young crop
    if (pick > 0.44) return [88, 146, 70];                   // pasture
    return [70, 138, 76];
  }
  if (h < 130) return [58, 128, 72];                         // green hills
  if (h < 215) return [74, 116, 78];                         // high meadow
  return [96, 108, 88];                                      // alpine grass
}

export function isCraterLake(x, z) {
  const cl = WORLD.craterLake;
  return Math.hypot(x - cl.x, z - cl.z) < cl.radius * 0.82;
}

// ---- deterministic props -------------------------------------------------

function scatter(count, seedBase, accept) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 40) {
    guard++;
    const i = seedBase + guard;
    const x = (hash01(i * 3) - 0.5) * 6200;
    const z = (hash01(i * 7) - 0.5) * 6200;
    const item = accept(x, z, i);
    if (item) out.push(item);
  }
  return out;
}

// Harbour town: a street grid of pastel blocks with varied roofs, a church
// spire, a helipad tower and a waterfront row. Windows are drawn by the
// renderer from each building's seed so dusk can light them.
export function buildTown() {
  const buildings = [];
  const { x: cx, z: cz } = WORLD.town;
  let seed = 5000;
  for (let gx = -6; gx <= 6; gx++) {
    for (let gz = -6; gz <= 6; gz++) {
      seed += 17;
      if (hash01(seed) < 0.16) continue;                    // park / plaza gaps
      const bx = cx + gx * 58 + (hash01(seed + 1) - 0.5) * 16;
      const bz = cz + gz * 58 + (hash01(seed + 2) - 0.5) * 16;
      if (Math.hypot(bx - cx, bz - cz) > WORLD.town.radius * 0.92) continue;
      const centreBoost = 1 - Math.hypot(gx, gz) / 9;
      const height = 16 + hash01(seed + 3) * 34 + centreBoost * 46;
      buildings.push({
        x: bx, z: bz, w: 26 + hash01(seed + 4) * 18, d: 26 + hash01(seed + 5) * 18,
        h: height, seed,
        hue: Math.floor(hash01(seed + 6) * 6),
        roof: hash01(seed + 7) > 0.55 ? 'gable' : 'flat',
      });
    }
  }
  buildings.push({ x: cx - 30, z: cz - 40, w: 30, d: 30, h: 96, seed: 9101, hue: 0, roof: 'spire' });
  buildings.push({ x: cx + 150, z: cz + 120, w: 44, d: 44, h: 74, seed: 9102, hue: 3, roof: 'helipad' });
  buildings.push({ x: cx + 60, z: cz - 170, w: 58, d: 34, h: 52, seed: 9103, hue: 1, roof: 'flat' });
  return buildings;
}

export const BUILDING_PALETTE = [
  [242, 228, 204], [238, 196, 168], [214, 226, 238],
  [246, 214, 178], [226, 204, 222], [206, 232, 210],
];
export const ROOF_PALETTE = [
  [176, 84, 62], [120, 92, 84], [84, 104, 128], [196, 120, 72],
];

export function buildTrees() {
  return scatter(520, 20000, (x, z, i) => {
    const h = heightAt(x, z);
    if (h < 6 || h > 240) return null;
    if (Math.hypot(x - WORLD.town.x, z - WORLD.town.z) < WORLD.town.radius) return null;
    if (Math.abs(x - WORLD.runway.x) < 90 && Math.abs(z - WORLD.runway.z) < 420) return null;
    const autumn = hash01(i) > 0.82;
    return { x, z, h, size: 9 + hash01(i + 1) * 13, seed: i, autumn };
  });
}

export function buildBoats() {
  const boats = [];
  for (let i = 0; i < 14; i++) {
    const ang = hash01(30000 + i * 3) * Math.PI * 2;
    const rad = 1250 + hash01(30000 + i * 7) * 1500;
    const x = Math.cos(ang) * rad;
    const z = 300 + Math.sin(ang) * rad;
    if (heightAt(x, z) > -4) continue;
    boats.push({ x, z, heading: hash01(30000 + i * 11) * Math.PI * 2, seed: 30000 + i });
  }
  return boats;
}

export function buildBalloons() {
  return [
    { x: 520, z: -260, alt: 330, hue: 0, phase: 0.4 },
    { x: -720, z: 620, alt: 390, hue: 1, phase: 2.2 },
    { x: 1180, z: 420, alt: 300, hue: 2, phase: 4.1 },
    { x: -300, z: -820, alt: 430, hue: 3, phase: 1.3 },
  ];
}

export function buildTurbines() {
  const out = [];
  for (let i = 0; i < 7; i++) {
    const x = -1250 + i * 130;
    const z = 1250 + Math.sin(i * 1.4) * 90;
    out.push({ x, z, h: heightAt(x, z), phase: i * 0.9 });
  }
  return out;
}

export function buildClouds() {
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (hash01(40000 + i * 3) - 0.5) * 7600,
      z: (hash01(40000 + i * 7) - 0.5) * 7600,
      alt: 700 + hash01(40000 + i * 11) * 430,
      size: 52 + hash01(40000 + i * 13) * 84,
      seed: 40000 + i * 101,
      drift: 2 + hash01(40000 + i * 17) * 4,
    });
  }
  return clouds;
}

// The weather cell: a rain shaft with gusty turbulence the pilot can skirt
// or punch through for the storm bonus. It drifts slowly across the bay.
export const WEATHER_CELL = { x: 1750, z: -150, radius: 620, top: 780 };

export function weatherAt(x, z, alt, time) {
  const cx = WEATHER_CELL.x + Math.sin(time * 0.008) * 240;
  const cz = WEATHER_CELL.z + Math.cos(time * 0.006) * 200;
  const d = Math.hypot(x - cx, z - cz);
  const inside = Math.max(0, 1 - d / WEATHER_CELL.radius);
  return {
    centreX: cx, centreZ: cz, distance: d,
    rain: alt < WEATHER_CELL.top ? inside : inside * 0.3,
    turbulence: inside * inside,
  };
}
