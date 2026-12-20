// Solstice Isles — the flying itself: a twelve-ring grand tour, cargo
// drops onto island pads, a scored landing challenge and a storm bonus.
// One sortie chains all three disciplines; the score rewards centre hits,
// soft touchdowns and brave weather flying, in that order.

export const RING_COURSE = [
  { name: 'Harbour Gate', x: 420, z: 260, alt: 210, radius: 46 },
  { name: 'Saffron Turn', x: 1150, z: -80, alt: 260, radius: 44 },
  { name: 'Coral Peak', x: 1560, z: -640, alt: 430, radius: 42 },
  { name: 'Tern Rock', x: 700, z: -1500, alt: 300, radius: 42 },
  { name: 'Vesper Shoulder', x: -420, z: -1420, alt: 520, radius: 40 },
  { name: 'Crater Lake', x: -980, z: -1180, alt: 470, radius: 40 },
  { name: 'Ember Isle', x: -1720, z: 220, alt: 380, radius: 42 },
  { name: 'Mistral Holm', x: -720, z: 1980, alt: 340, radius: 44 },
  { name: 'Lighthouse Run', x: 980, z: 380, alt: 190, radius: 40 },
  { name: 'Saffron Cay', x: 2080, z: 880, alt: 260, radius: 44 },
  { name: 'Town Circuit', x: 180, z: 1180, alt: 240, radius: 42 },
  { name: 'Final Gate', x: -260, z: 1420, alt: 180, radius: 40 },
];

// Cargo pads: press B to drop a crate under a parachute; the closer the
// crate lands to the pad centre, the bigger the delivery bonus.
export const CARGO_PADS = [
  { name: 'Harbour pad', x: 760, z: 1080, radius: 60 },
  { name: 'Ember village', x: -1680, z: 330, radius: 55 },
  { name: 'Saffron jetty', x: 2020, z: 790, radius: 55 },
  { name: 'Mistral farm', x: -580, z: 2060, radius: 60 },
];

export const DIFFICULTIES = [
  { id: 'relaxed', label: 'Relaxed', wind: 0.4, stall: 24, scoreMul: 1 },
  { id: 'sport', label: 'Sport', wind: 1, stall: 30, scoreMul: 1.5 },
  { id: 'ace', label: 'Ace', wind: 1.8, stall: 36, scoreMul: 2.2 },
];

export function createSortie(difficultyIndex = 1) {
  return {
    difficulty: DIFFICULTIES[difficultyIndex],
    ringIndex: 0,
    ringsHit: 0,
    centreHits: 0,
    cargoDelivered: 0,
    cargoIndex: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    startedAt: 0,
    finishedAt: 0,
    landing: null,
    stormSeconds: 0,
    phase: 'rings',           // rings -> cargo -> landing -> done
    message: '',
    messageUntil: 0,
  };
}

export function currentObjective(sortie) {
  if (sortie.phase === 'rings') {
    const ring = RING_COURSE[sortie.ringIndex];
    return ring ? { kind: 'ring', label: `Ring ${sortie.ringIndex + 1}/12 · ${ring.name}`, ...ring } : null;
  }
  if (sortie.phase === 'cargo') {
    const pad = CARGO_PADS[sortie.cargoIndex];
    return pad ? { kind: 'cargo', label: `Cargo ${sortie.cargoIndex + 1}/4 · ${pad.name} — press B to drop`, x: pad.x, z: pad.z, alt: 160, radius: pad.radius } : null;
  }
  if (sortie.phase === 'landing') {
    return { kind: 'landing', label: 'Land on Runway 36 — soft and centred', x: -260, z: 760, alt: 60, radius: 50 };
  }
  return null;
}

// Score a ring pass by how close to the centre the aircraft crossed.
export function scoreRingPass(sortie, centreDistance, radius, speed) {
  const quality = Math.max(0, 1 - centreDistance / radius);
  sortie.combo += 1;
  sortie.bestCombo = Math.max(sortie.bestCombo, sortie.combo);
  const centre = quality > 0.72;
  if (centre) sortie.centreHits += 1;
  const points = Math.round((300 + quality * 700 + Math.min(200, speed)) * (1 + sortie.combo * 0.08) * sortie.difficulty.scoreMul);
  sortie.score += points;
  sortie.ringsHit += 1;
  sortie.ringIndex += 1;
  if (sortie.ringIndex >= RING_COURSE.length) sortie.phase = 'cargo';
  return { points, centre, quality };
}

export function scoreCargoDrop(sortie, padDistance, padRadius) {
  const quality = Math.max(0, 1 - padDistance / (padRadius * 2.4));
  const points = Math.round((150 + quality * 850) * sortie.difficulty.scoreMul);
  sortie.score += points;
  if (padDistance <= padRadius) sortie.cargoDelivered += 1;
  sortie.cargoIndex += 1;
  if (sortie.cargoIndex >= CARGO_PADS.length) sortie.phase = 'landing';
  return { points, quality, onPad: padDistance <= padRadius };
}

// Landing grade from touchdown sink rate, centreline offset and speed.
export function gradeLanding(sinkRate, centreOffset, touchdownSpeed) {
  const softness = Math.max(0, 1 - Math.abs(sinkRate) / 6);
  const centred = Math.max(0, 1 - Math.abs(centreOffset) / 23);
  const pace = Math.max(0, 1 - Math.abs(touchdownSpeed - 34) / 30);
  const total = softness * 0.5 + centred * 0.32 + pace * 0.18;
  const label = total > 0.86 ? 'Greased it' : total > 0.68 ? 'Smooth arrival'
    : total > 0.48 ? 'Firm but fair' : total > 0.28 ? 'A carrier landing' : 'Any landing you walk away from';
  return { total, softness, centred, pace, label, points: Math.round(total * 1500) };
}

export function sortieSummary(sortie, elapsedSeconds) {
  const timeBonus = Math.max(0, Math.round(900 - elapsedSeconds * 1.1));
  const stormBonus = Math.round(sortie.stormSeconds * 12);
  return {
    rings: `${sortie.ringsHit}/12`,
    centreHits: sortie.centreHits,
    cargo: `${sortie.cargoDelivered}/4`,
    bestCombo: sortie.bestCombo,
    landing: sortie.landing ? sortie.landing.label : '—',
    timeBonus,
    stormBonus,
    total: sortie.score + timeBonus + stormBonus,
  };
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function compassLabel(headingDeg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(((headingDeg % 360) + 360) % 360 / 45) % 8];
}
