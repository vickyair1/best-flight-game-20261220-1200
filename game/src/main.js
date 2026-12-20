// Solstice Isles — flight model, input, cameras, scoring hooks and the
// deterministic screenshot scenes. One sortie chains the twelve-ring
// grand tour, four parachute cargo drops and a scored Runway 36 landing
// over a seven-island archipelago with a live storm cell and four skies.

import { THEMES, themeByIndex, paintSky, paintGrade } from './sky.js';
import {
  heightAt, buildTown, buildTrees, buildBoats, buildBalloons,
  buildTurbines, buildClouds, ISLANDS, WORLD, weatherAt,
} from './world.js';
import { drawWorld } from './render.js';
import { drawAircraft, drawCockpit, drawContrails } from './aircraft.js';
import {
  drawCompass, drawTapes, drawScoreCard, drawMissionCard, drawMinimap,
  drawTargetMarker, drawBanner, drawWarnings, drawControlsHint, drawOverlay,
} from './hud.js';
import {
  RING_COURSE, CARGO_PADS, createSortie, currentObjective, scoreRingPass,
  scoreCargoDrop, gradeLanding, sortieSummary,
} from './missions.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const assets = {
  buildings: buildTown(),
  trees: buildTrees(),
  boats: buildBoats(),
  balloons: buildBalloons(),
  turbines: buildTurbines(),
  clouds: buildClouds(),
  islands: ISLANDS,
  rings: RING_COURSE,
};

const audio = new FlightAudio();
const keys = new Set();
const mouse = { x: 0, y: 0, active: false };

function freshState() {
  return {
    mode: 'menu',                    // menu | flying | paused | finished | shot
    camera: 'chase',                 // chase | cockpit
    themeIndex: 0,
    x: -60, z: 1820, alt: 210,
    heading: -0.1, pitch: 0.02, roll: 0.12,
    rollInput: 0, pitchInput: 0,
    speed: 62, vspeed: 0, throttle: 0.68,
    gear: 1, gearTarget: 1, flaps: 0.4, flapsTarget: 0.4,
    planeScreenX: 0.56, planeScreenY: 0.57,
    sortie: createSortie(1),
    difficultyIndex: 1,
    crates: [],
    cargoCooldown: 0,
    elapsed: 0,
    time: 0,
    banner: '', bannerSub: '', bannerUntil: -1,
    stallWarn: false, pullUpWarn: false, gearWarn: false,
    landed: false,
    cam: { x: 0, z: 0, alt: 220, heading: 0, pitch: 0, roll: 0 },
    trails: [[], []],
    summary: null,
    themeTimer: 0,
  };
}

let state = freshState();

function announce(main, sub = '', seconds = 2.6) {
  state.banner = main;
  state.bannerSub = sub;
  state.bannerUntil = state.time + seconds;
  if (statusEl) statusEl.textContent = sub ? `${main}. ${sub}` : main;
}

function resetSortie(keepMode = 'flying') {
  const difficulty = state.difficultyIndex;
  state = freshState();
  state.difficultyIndex = difficulty;
  state.sortie = createSortie(difficulty);
  state.mode = keepMode;
  state.sortie.startedAt = state.time;
  announce('Ring 1 · Harbour Gate', 'Thread the gold rings, drop the cargo, grease Runway 36', 3.4);
}

// ---- deterministic screenshot scenes -------------------------------------
// Each ?shot= scene is the real game at a frozen, authored moment: same
// renderer, same HUD, one sky and one story per frame.
function applyShot(name) {
  state.mode = 'shot';
  state.time = 42.5;
  if (name === 'final') {
    state.themeIndex = 0;                       // golden hour
    state.camera = 'chase';
    Object.assign(state, {
      x: -40, z: 1910, alt: 252, heading: -0.13, pitch: -0.045, roll: 0.34,
      speed: 58, throttle: 0.52, gear: 1, gearTarget: 1, flaps: 0.65, flapsTarget: 0.65,
      planeScreenX: 0.58, planeScreenY: 0.54, elapsed: 386,
    });
    state.sortie.ringIndex = 11;
    state.sortie.ringsHit = 11;
    state.sortie.centreHits = 6;
    state.sortie.combo = 5;
    state.sortie.score = 12840;
  } else if (name === 'cockpit') {
    state.themeIndex = 1;                       // high noon
    state.camera = 'cockpit';
    Object.assign(state, {
      x: 415, z: -30, alt: 262, heading: 3.12, pitch: -0.17, roll: -0.1,
      speed: 74, throttle: 0.78, gear: 0, gearTarget: 0, flaps: 0, flapsTarget: 0,
      elapsed: 24,
    });
    state.sortie.ringIndex = 0;
    state.sortie.ringsHit = 0;
    state.sortie.centreHits = 0;
    state.sortie.combo = 0;
    state.sortie.score = 0;
  } else if (name === 'ring') {
    state.themeIndex = 1;                       // high noon
    state.camera = 'chase';
    Object.assign(state, {
      x: 1240, z: -375, alt: 388, heading: 0.89, pitch: 0.06, roll: 0.72,
      speed: 96, throttle: 0.94, gear: 0, gearTarget: 0, flaps: 0, flapsTarget: 0,
      planeScreenX: 0.37, planeScreenY: 0.57, elapsed: 128,
    });
    state.sortie.ringIndex = 2;
    state.sortie.ringsHit = 2;
    state.sortie.centreHits = 2;
    state.sortie.combo = 7;
    state.sortie.score = 3910;
    state.crates.push({ x: 1440, z: -540, alt: 325, vy: -9, seed: 7 });
    announce('CENTRE HIT  +1,240', 'Combo ×7 · Coral Peak next', 99);
  } else if (name === 'chase') {
    state.themeIndex = 2;                       // blue-hour dusk
    state.camera = 'chase';
    Object.assign(state, {
      x: 240, z: 1420, alt: 315, heading: -0.16, pitch: -0.02, roll: -0.3,
      speed: 82, throttle: 0.72, gear: 0, gearTarget: 0, flaps: 0.2, flapsTarget: 0.2,
      planeScreenX: 0.52, planeScreenY: 0.55, elapsed: 472,
    });
    state.sortie.phase = 'cargo';
    state.sortie.ringIndex = 12;
    state.sortie.ringsHit = 12;
    state.sortie.centreHits = 7;
    state.sortie.cargoIndex = 0;
    state.sortie.cargoDelivered = 0;
    state.sortie.score = 14960;
    state.crates.push({ x: 610, z: 1010, alt: 240, vy: -9, seed: 3 });
  }
  updateCamera(0);
  seedContrails();
}

// Pre-fill wingtip contrails for the frozen scenes so speed reads in a
// still frame exactly as it does in play.
function seedContrails() {
  const w = canvas.clientWidth || 1280;
  const h = canvas.clientHeight || 720;
  const span = Math.min(w, h) * 0.86;
  const cx = w * state.planeScreenX;
  const cy = h * state.planeScreenY;
  state.trails = [[], []];
  for (const [index, side] of [[0, -1], [1, 1]]) {
    const tipX = cx + Math.cos(state.roll * 0.92) * side * span / 2;
    const tipY = cy + Math.sin(state.roll * 0.92) * side * span / 2;
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      state.trails[index].push({
        x: tipX - Math.sin(state.heading) * 0 + (side * -t * span * 0.1) - t * t * span * 0.22,
        y: tipY + t * span * 0.34 + Math.sin(t * 5 + side) * 4,
      });
    }
  }
}

function updateCamera(dt) {
  const fx = Math.sin(state.heading);
  const fz = -Math.cos(state.heading);
  if (state.camera === 'cockpit') {
    state.cam = {
      x: state.x + fx * 4, z: state.z + fz * 4, alt: state.alt + 2.4,
      heading: state.heading, pitch: state.pitch * 0.92, roll: state.roll,
    };
  } else {
    const back = 42;
    const target = {
      x: state.x - fx * back, z: state.z - fz * back,
      alt: state.alt + 15,
      heading: state.heading, pitch: state.pitch * 0.55 - 0.055, roll: state.roll * 0.82,
    };
    if (dt > 0 && state.mode === 'flying') {
      const k = Math.min(1, dt * 5.5);
      for (const key of ['x', 'z', 'alt', 'heading', 'pitch', 'roll']) {
        let delta = target[key] - state.cam[key];
        if (key === 'heading') {
          while (delta > Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
        }
        state.cam[key] += delta * k;
      }
    } else {
      state.cam = target;
    }
  }
}

// ---- flight model ---------------------------------------------------------
function stepFlight(dt) {
  const diff = state.sortie.difficulty;
  let rollIn = 0;
  let pitchIn = 0;
  if (keys.has('arrowleft') || keys.has('a')) rollIn -= 1;
  if (keys.has('arrowright') || keys.has('d')) rollIn += 1;
  if (keys.has('arrowup')) pitchIn += 1;
  if (keys.has('arrowdown')) pitchIn -= 1;
  if (mouse.active) {
    rollIn += Math.max(-1, Math.min(1, mouse.x * 1.6));
    pitchIn += Math.max(-1, Math.min(1, -mouse.y * 1.5));
  }
  state.rollInput = Math.max(-1, Math.min(1, rollIn));
  state.pitchInput = Math.max(-1, Math.min(1, pitchIn));

  const targetRoll = state.rollInput * 1.05;
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 3.4);
  const targetPitch = state.pitchInput * 0.42;
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 2.6);
  state.heading += Math.sin(state.roll) * dt * (52 / Math.max(34, state.speed)) * 1.55;

  if (keys.has('w')) state.throttle = Math.min(1, state.throttle + dt * 0.55);
  if (keys.has('s')) state.throttle = Math.max(0, state.throttle - dt * 0.55);
  const brake = keys.has(' ') ? 16 : 0;
  const thrust = state.throttle * 34;
  const drag = 0.0038 * state.speed * state.speed + state.gear * 2.4 + state.flaps * 2.2 + brake;
  const gravityAlong = -Math.sin(state.pitch) * 26;
  state.speed = Math.max(0, Math.min(132, state.speed + (thrust - drag + gravityAlong) * dt * 0.62));

  const stallSpeed = diff.stall - state.flaps * 6;
  state.stallWarn = state.speed < stallSpeed + 4 && !state.landed;
  let liftSink = 0;
  if (state.speed < stallSpeed) {
    liftSink = (stallSpeed - state.speed) * 0.85;
    state.pitch -= dt * 0.35;
  }
  const weather = weatherAt(state.x, state.z, state.alt, state.time);
  const gust = weather.turbulence * Math.sin(state.time * 6.7) * 3.4 * diff.wind;
  state.vspeed = Math.sin(state.pitch) * state.speed * 0.72 - liftSink + gust;
  state.alt += state.vspeed * dt;
  const fx = Math.sin(state.heading);
  const fz = -Math.cos(state.heading);
  const windX = Math.sin(state.time * 0.05) * 3.2 * diff.wind;
  state.x += (fx * state.speed + windX) * dt;
  state.z += fz * state.speed * dt;
  state.x = Math.max(-4200, Math.min(4200, state.x));
  state.z = Math.max(-4200, Math.min(4200, state.z));
  state.alt = Math.min(1500, state.alt);
  if (weather.rain > 0.3) state.sortie.stormSeconds += dt;

  state.gear += Math.sign(state.gearTarget - state.gear) * Math.min(Math.abs(state.gearTarget - state.gear), dt * 0.55);
  state.flaps += Math.sign(state.flapsTarget - state.flaps) * Math.min(Math.abs(state.flapsTarget - state.flaps), dt * 0.8);
  state.cargoCooldown = Math.max(0, state.cargoCooldown - dt);
  state.elapsed += dt;

  // Slow auto day-cycle under the manual T key.
  state.themeTimer += dt;
  if (state.themeTimer > 150) {
    state.themeTimer = 0;
    state.themeIndex = (state.themeIndex + 1) % THEMES.length;
    announce(THEMES[state.themeIndex].label, 'The archipelago relights itself', 2.2);
  }

  checkObjective(dt, weather);
  stepCrates(dt);
  checkGround(weather);
}

function checkObjective(dt, weather) {
  const objective = currentObjective(state.sortie);
  state.pullUpWarn = false;
  state.gearWarn = false;
  if (!objective) return;
  const ground = Math.max(0, heightAt(state.x, state.z));
  state.pullUpWarn = state.alt - ground < 64 && state.vspeed < -8;
  state.gearWarn = state.sortie.phase === 'landing' && state.alt - ground < 190 && state.gear < 0.9;
  if (objective.kind === 'ring') {
    const dist = Math.hypot(objective.x - state.x, objective.alt - state.alt, objective.z - state.z);
    if (dist < objective.radius * 0.92) {
      const result = scoreRingPass(state.sortie, dist, objective.radius, state.speed);
      audio.ringChime(result.centre);
      const next = currentObjective(state.sortie);
      announce(
        result.centre ? `CENTRE HIT  +${result.points.toLocaleString('en-GB')}` : `Ring threaded  +${result.points.toLocaleString('en-GB')}`,
        next ? `Next: ${next.label}` : '',
      );
    } else if (dist > objective.radius * 3.2 && state.sortie.combo > 2 && dt > 0) {
      // Combo survives navigation; it only breaks on a missed ring pass,
      // which the generous capture radius makes a deliberate choice.
    }
  }
}

function dropCargo() {
  if (state.mode !== 'flying' || state.sortie.phase !== 'cargo' || state.cargoCooldown > 0) return;
  state.cargoCooldown = 1.2;
  state.crates.push({
    x: state.x, z: state.z, alt: state.alt - 4,
    vx: Math.sin(state.heading) * state.speed * 0.32,
    vz: -Math.cos(state.heading) * state.speed * 0.32,
    vy: -2, seed: Math.floor(state.time * 10),
  });
  announce('Cargo away', 'Watch the parachute drift onto the pad', 1.8);
}

function stepCrates(dt) {
  for (const crate of state.crates) {
    crate.vy = Math.max(-9.5, crate.vy - dt * 7);
    crate.alt += crate.vy * dt;
    crate.x += ((crate.vx || 0) + Math.sin(state.time * 0.4 + crate.seed) * 2.4) * dt;
    crate.z += (crate.vz || 0) * dt;
    crate.vx = (crate.vx || 0) * (1 - dt * 0.7);
    crate.vz = (crate.vz || 0) * (1 - dt * 0.7);
    const ground = Math.max(0, heightAt(crate.x, crate.z));
    if (crate.alt <= ground + 1 && !crate.landed) {
      crate.landed = true;
      crate.alt = ground + 1;
      if (state.sortie.phase === 'cargo') {
        const pad = CARGO_PADS[state.sortie.cargoIndex];
        const dist = Math.hypot(pad.x - crate.x, pad.z - crate.z);
        const result = scoreCargoDrop(state.sortie, dist, pad.radius);
        audio.cargoThunk(result.onPad);
        const next = currentObjective(state.sortie);
        announce(
          result.onPad ? `On the pad  +${result.points.toLocaleString('en-GB')}` : `Delivered ${Math.round(dist)} m out  +${result.points.toLocaleString('en-GB')}`,
          next ? `Next: ${next.label}` : '',
        );
      }
    }
  }
  state.crates = state.crates.filter((crate) => !crate.landed || state.mode === 'shot');
}

function checkGround(weather) {
  const ground = Math.max(0, heightAt(state.x, state.z));
  if (state.alt > ground + 3.2 || state.landed) return;
  const rw = WORLD.runway;
  const onRunway = Math.abs(state.x - rw.x) < rw.width * 0.72
    && Math.abs(state.z - rw.z) < rw.length * 0.52;
  if (onRunway && state.gear > 0.85 && state.vspeed > -9) {
    state.landed = true;
    state.alt = ground + 3.2;
    const grade = gradeLanding(state.vspeed, state.x - rw.x, state.speed);
    state.sortie.landing = grade;
    state.sortie.score += Math.round(grade.points * state.sortie.difficulty.scoreMul);
    audio.touchdown(grade.total > 0.68);
    if (state.sortie.phase === 'landing') {
      state.sortie.phase = 'done';
      state.sortie.finishedAt = state.time;
      state.summary = sortieSummary(state.sortie, state.elapsed);
      state.mode = 'finished';
      announce(grade.label, `Landing +${grade.points.toLocaleString('en-GB')}`, 4);
    } else {
      announce(grade.label, 'Touch-and-go — the tour continues', 2.6);
      state.landed = false;
      state.alt = ground + 26;
      state.speed = Math.max(state.speed, 48);
      state.pitch = 0.14;
    }
    return;
  }
  // Rough arrival anywhere else: bounce back into the sky with a lesson.
  announce('That was terrain, not runway', 'Gear down, flaps out, aim for the numbers', 3);
  state.alt = ground + 90;
  state.speed = Math.max(state.speed, 56);
  state.pitch = 0.16;
  state.roll *= 0.3;
  state.sortie.combo = 0;
}

// ---- render ---------------------------------------------------------------
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function render() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const theme = themeByIndex(state.themeIndex);
  paintSky(ctx, w, h, theme, state.cam.heading, state.cam.pitch, state.cam.roll, state.time);
  const { project, weather } = drawWorld(ctx, state, theme, assets, w, h, state.time);
  if (state.camera === 'chase') {
    if (state.speed > 66) drawContrails(ctx, state.trails, theme);
    const tips = drawAircraft(ctx, state, theme, w, h, state.time);
    if (state.mode === 'flying' && state.speed > 66) {
      for (const [index, tip] of [[0, tips.leftTip], [1, tips.rightTip]]) {
        state.trails[index].unshift(tip);
        state.trails[index] = state.trails[index].slice(0, 30).map((p, i) => ({
          x: p.x, y: p.y + (i > 0 ? 1.6 : 0),
        }));
      }
    }
  } else {
    drawCockpit(ctx, state, theme, assets, w, h);
  }
  paintGrade(ctx, w, h, theme);
  const objective = currentObjective(state.sortie);
  drawCompass(ctx, state, w);
  drawScoreCard(ctx, state, theme);
  if (state.camera === 'chase') {
    drawTapes(ctx, state, w, h);
    drawMissionCard(ctx, state, objective, w, h);
    drawMinimap(ctx, state, assets, w, h);
  }
  drawTargetMarker(ctx, state, objective, project, w, h);
  drawBanner(ctx, state, w, h);
  drawWarnings(ctx, state, weather, w, h);
  drawControlsHint(ctx, w, h);
  if (state.mode === 'menu' || state.mode === 'paused' || state.mode === 'finished') {
    drawOverlay(ctx, state, state.summary, w, h);
  }
}

// ---- input ----------------------------------------------------------------
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) event.preventDefault();
  keys.add(key);
  audio.ensureStarted();
  if (state.mode === 'menu' && (key === 'enter' || key === ' ')) {
    resetSortie('flying');
    return;
  }
  if (key === 'q' && state.mode === 'menu') {
    state.difficultyIndex = (state.difficultyIndex + 1) % 3;
    state.sortie = createSortie(state.difficultyIndex);
  }
  if (key === 'p' || key === 'escape') {
    if (state.mode === 'flying') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'flying';
  }
  if (key === 'r' && state.mode !== 'shot') resetSortie('flying');
  if (state.mode !== 'flying') return;
  if (key === 'c') {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    updateCamera(0);
  }
  if (key === 't') {
    state.themeIndex = (state.themeIndex + 1) % THEMES.length;
    state.themeTimer = 0;
    announce(THEMES[state.themeIndex].label, '', 1.6);
  }
  if (key === 'g') state.gearTarget = state.gearTarget > 0.5 ? 0 : 1;
  if (key === 'f') state.flapsTarget = state.flapsTarget > 0.5 ? 0 : 1;
  if (key === 'b') dropCargo();
  if (key === 'm') announce(audio.toggle() ? 'Sound on' : 'Sound off', '', 1.2);
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('mousemove', (event) => {
  mouse.x = (event.clientX / window.innerWidth - 0.5) * 2;
  mouse.y = (event.clientY / window.innerHeight - 0.5) * 2;
  mouse.active = true;
});
window.addEventListener('mousedown', () => {
  audio.ensureStarted();
  if (state.mode === 'menu') resetSortie('flying');
});

// ---- boot + loop ------------------------------------------------------------
const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  applyShot(shotName);
} else {
  updateCamera(0);
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (state.mode === 'flying') {
    state.time += dt;
    stepFlight(dt);
    updateCamera(dt);
    audio.update(state.throttle, state.speed, weatherAt(state.x, state.z, state.alt, state.time).rain, false);
  } else if (state.mode === 'menu') {
    state.time += dt * 0.35;
    state.heading += dt * 0.012;
    updateCamera(0);
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
