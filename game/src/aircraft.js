// Solstice Isles — the Solstice-9 tourer, outside and in.
// Chase view draws a big banked low-wing aircraft from behind-above-side:
// swept tapered wings with panel lines and orange winglets, cheatline
// swoosh, cabin windows, bubble canopy with a helmeted pilot, sunburst
// fin, spatted gear, nav-light halos and wingtip contrails at speed.
// Cockpit view is a glass panel: EFIS primary flight display with
// synthetic vision, lit six-pack, moving-map GPS and throttle quadrant.

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Wingtip contrails: two fading ribbons the caller feeds with past tip
// positions, widening and dissolving behind the aircraft.
export function drawContrails(ctx, trails, theme) {
  for (const trail of trails) {
    if (trail.length < 3) continue;
    for (let i = 1; i < trail.length; i++) {
      const t = i / trail.length;
      ctx.strokeStyle = `rgba(252,252,255,${(0.5 * (1 - t)).toFixed(3)})`;
      ctx.lineWidth = 2 + t * 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
  }
}

// The aircraft in chase view. cx/cy is the fuselage centre, span the wing
// span in pixels; roll banks it, pitch foreshortens it, gear/flaps show.
export function drawAircraft(ctx, state, theme, w, h, time) {
  const cx = w * state.planeScreenX;
  const cy = h * state.planeScreenY;
  const span = Math.min(w, h) * 0.86;
  const bank = state.roll * 0.92;
  const pitchSquash = 1 - Math.abs(state.pitch) * 0.35;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank);
  ctx.scale(1, pitchSquash);

  const S = span / 2;               // half-span unit
  const body = ctx.createLinearGradient(-S * 0.16, 0, S * 0.16, 0);
  body.addColorStop(0, '#dfe7ee');
  body.addColorStop(0.38, '#ffffff');
  body.addColorStop(0.72, '#f2e9dc');
  body.addColorStop(1, '#b9c4cf');

  // Tailplane first (nearest the camera, drawn under the fin).
  for (const side of [-1, 1]) {
    const tail = ctx.createLinearGradient(0, S * 0.34, side * S * 0.42, S * 0.46);
    tail.addColorStop(0, '#eef3f7');
    tail.addColorStop(1, '#c3cedb');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(side * S * 0.05, S * 0.3);
    ctx.lineTo(side * S * 0.44, S * 0.42);
    ctx.lineTo(side * S * 0.46, S * 0.5);
    ctx.lineTo(side * S * 0.06, S * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(side * S * 0.4, S * 0.41);
    ctx.lineTo(side * S * 0.46, S * 0.42);
    ctx.lineTo(side * S * 0.46, S * 0.5);
    ctx.lineTo(side * S * 0.4, S * 0.485);
    ctx.closePath();
    ctx.fill();
  }

  // Main wings: swept, tapered, with aileron hinges, flap split, panel
  // and rivet lines, fuel caps and upturned orange winglets.
  for (const side of [-1, 1]) {
    const wingGrad = ctx.createLinearGradient(0, -S * 0.1, side * S, S * 0.16);
    wingGrad.addColorStop(0, '#f7fafc');
    wingGrad.addColorStop(0.55, '#e3ebf2');
    wingGrad.addColorStop(1, '#aebfcc');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(side * S * 0.1, -S * 0.14);
    ctx.quadraticCurveTo(side * S * 0.55, -S * 0.1, side * S * 0.97, S * 0.02);
    ctx.lineTo(side * S * 1.0, S * 0.1);
    ctx.quadraticCurveTo(side * S * 0.55, S * 0.15, side * S * 0.12, S * 0.17);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,90,110,0.45)';
    ctx.lineWidth = Math.max(1, S * 0.006);
    ctx.stroke();
    // Cheatline swoosh along the wing.
    ctx.strokeStyle = '#e4572e';
    ctx.lineWidth = S * 0.028;
    ctx.beginPath();
    ctx.moveTo(side * S * 0.14, S * 0.06);
    ctx.quadraticCurveTo(side * S * 0.55, S * 0.045, side * S * 0.95, S * 0.085);
    ctx.stroke();
    ctx.strokeStyle = '#146b8a';
    ctx.lineWidth = S * 0.014;
    ctx.beginPath();
    ctx.moveTo(side * S * 0.14, S * 0.1);
    ctx.quadraticCurveTo(side * S * 0.55, S * 0.085, side * S * 0.95, S * 0.115);
    ctx.stroke();
    // Panel lines, aileron hinge, flap (deflects with state.flaps).
    ctx.strokeStyle = 'rgba(90,110,130,0.4)';
    ctx.lineWidth = Math.max(1, S * 0.005);
    for (const t of [0.3, 0.48, 0.66, 0.82]) {
      ctx.beginPath();
      ctx.moveTo(side * S * t, -S * (0.115 - t * 0.09));
      ctx.lineTo(side * S * t, S * (0.155 - t * 0.05));
      ctx.stroke();
    }
    const flapDrop = state.flaps * S * 0.05;
    ctx.fillStyle = 'rgba(190,204,218,0.9)';
    ctx.beginPath();
    ctx.moveTo(side * S * 0.16, S * 0.16);
    ctx.lineTo(side * S * 0.46, S * 0.145);
    ctx.lineTo(side * S * 0.46, S * 0.19 + flapDrop);
    ctx.lineTo(side * S * 0.16, S * 0.205 + flapDrop);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,110,130,0.5)';
    ctx.stroke();
    // Fuel cap and inspection plate.
    ctx.fillStyle = 'rgba(120,140,160,0.8)';
    ctx.beginPath();
    ctx.ellipse(side * S * 0.58, -S * 0.01, S * 0.022, S * 0.013, 0, 0, Math.PI * 2);
    ctx.fill();
    // Winglet, canted up and painted sunset orange.
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(side * S * 0.95, S * 0.02);
    ctx.lineTo(side * S * 1.02, -S * 0.13);
    ctx.lineTo(side * S * 1.05, -S * 0.12);
    ctx.lineTo(side * S * 1.0, S * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(side * S * 1.0, -S * 0.07);
    ctx.lineTo(side * S * 1.035, -S * 0.125);
    ctx.lineTo(side * S * 1.05, -S * 0.12);
    ctx.lineTo(side * S * 1.02, -S * 0.04);
    ctx.closePath();
    ctx.fill();
  }

  // Fuselage: nose far ahead at top, tapering tail toward the camera.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -S * 0.52);
  ctx.bezierCurveTo(S * 0.13, -S * 0.46, S * 0.17, -S * 0.2, S * 0.16, S * 0.02);
  ctx.bezierCurveTo(S * 0.15, S * 0.24, S * 0.09, S * 0.4, S * 0.035, S * 0.5);
  ctx.lineTo(-S * 0.035, S * 0.5);
  ctx.bezierCurveTo(-S * 0.09, S * 0.4, -S * 0.15, S * 0.24, -S * 0.16, S * 0.02);
  ctx.bezierCurveTo(-S * 0.17, -S * 0.2, -S * 0.13, -S * 0.46, 0, -S * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,90,110,0.4)';
  ctx.lineWidth = Math.max(1, S * 0.006);
  ctx.stroke();
  // Cheatline swoosh down both flanks.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#e4572e';
    ctx.lineWidth = S * 0.03;
    ctx.beginPath();
    ctx.moveTo(side * S * 0.1, -S * 0.42);
    ctx.quadraticCurveTo(side * S * 0.17, -S * 0.05, side * S * 0.07, S * 0.42);
    ctx.stroke();
    ctx.strokeStyle = '#146b8a';
    ctx.lineWidth = S * 0.015;
    ctx.beginPath();
    ctx.moveTo(side * S * 0.125, -S * 0.4);
    ctx.quadraticCurveTo(side * S * 0.185, -S * 0.05, side * S * 0.09, S * 0.42);
    ctx.stroke();
  }
  // Cabin windows and door outline.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const wy = -S * 0.06 + i * S * 0.11;
      const wx = side * S * (0.145 - i * 0.012);
      ctx.fillStyle = 'rgba(24,52,80,0.92)';
      roundedRect(ctx, wx - S * 0.026, wy - S * 0.032, S * 0.052, S * 0.064, S * 0.02);
      ctx.fill();
      ctx.fillStyle = 'rgba(190,230,255,0.55)';
      ctx.fillRect(wx - S * 0.018, wy - S * 0.026, S * 0.014, S * 0.05);
    }
  }
  // Cowling intakes and exhaust stain near the nose.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#22303e';
    ctx.beginPath();
    ctx.ellipse(side * S * 0.075, -S * 0.44, S * 0.038, S * 0.02, side * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(90,80,70,0.35)';
  ctx.beginPath();
  ctx.ellipse(S * 0.1, -S * 0.3, S * 0.03, S * 0.11, 0.15, 0, Math.PI * 2);
  ctx.fill();
  // Propeller blur disc with yellow tip arcs, seen edge-on ahead.
  ctx.save();
  ctx.translate(0, -S * 0.53);
  ctx.scale(1, 0.16);
  ctx.strokeStyle = 'rgba(40,48,60,0.28)';
  ctx.lineWidth = S * 0.05;
  ctx.beginPath(); ctx.arc(0, 0, S * 0.34, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(246,196,83,0.75)';
  ctx.lineWidth = S * 0.028;
  const propA = time * 42;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, S * 0.34, propA + i * 2.09, propA + i * 2.09 + 0.7);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.ellipse(0, -S * 0.52, S * 0.032, S * 0.052, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bubble canopy: tinted glass, frame arches, reflection streaks and the
  // pilot's helmet and shoulders inside.
  const canopy = ctx.createLinearGradient(-S * 0.11, -S * 0.34, S * 0.11, -S * 0.02);
  canopy.addColorStop(0, 'rgba(140,205,240,0.88)');
  canopy.addColorStop(0.45, 'rgba(52,110,160,0.92)');
  canopy.addColorStop(1, 'rgba(22,54,92,0.95)');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.moveTo(0, -S * 0.37);
  ctx.bezierCurveTo(S * 0.115, -S * 0.34, S * 0.13, -S * 0.12, S * 0.1, S * 0.03);
  ctx.quadraticCurveTo(0, S * 0.075, -S * 0.1, S * 0.03);
  ctx.bezierCurveTo(-S * 0.13, -S * 0.12, -S * 0.115, -S * 0.34, 0, -S * 0.37);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2f4f6';
  ctx.beginPath();
  ctx.arc(0, -S * 0.16, S * 0.052, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.arc(0, -S * 0.16, S * 0.052, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  ctx.fillStyle = '#22303e';
  roundedRect(ctx, -S * 0.04, -S * 0.185, S * 0.08, S * 0.032, S * 0.014);
  ctx.fill();
  ctx.fillStyle = '#31506e';
  ctx.beginPath();
  ctx.ellipse(0, -S * 0.045, S * 0.075, S * 0.05, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = S * 0.016;
  ctx.beginPath();
  ctx.moveTo(-S * 0.085, -S * 0.3);
  ctx.quadraticCurveTo(-S * 0.05, -S * 0.14, -S * 0.075, -S * 0.02);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,246,250,0.9)';
  ctx.lineWidth = S * 0.014;
  ctx.beginPath();
  ctx.moveTo(0, -S * 0.37);
  ctx.lineTo(0, S * 0.05);
  ctx.stroke();

  // Sunburst fin rising toward the camera, rudder hinge and registration.
  const finGrad = ctx.createLinearGradient(0, S * 0.12, 0, S * 0.52);
  finGrad.addColorStop(0, '#f6c453');
  finGrad.addColorStop(0.55, '#e4572e');
  finGrad.addColorStop(1, '#b23a1e');
  ctx.fillStyle = finGrad;
  ctx.beginPath();
  ctx.moveTo(-S * 0.018, S * 0.14);
  ctx.quadraticCurveTo(-S * 0.03, S * 0.36, -S * 0.045, S * 0.52);
  ctx.lineTo(S * 0.045, S * 0.52);
  ctx.quadraticCurveTo(S * 0.03, S * 0.36, S * 0.018, S * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,200,0.8)';
  ctx.lineWidth = S * 0.01;
  for (let i = 0; i < 5; i++) {
    const fy = S * (0.2 + i * 0.07);
    ctx.beginPath();
    ctx.moveTo(-S * 0.03, fy);
    ctx.lineTo(S * 0.03, fy - S * 0.03);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = `800 ${S * 0.055}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(0, S * 0.4);
  ctx.fillText('S9', 0, S * 0.02);
  ctx.restore();

  // Spatted landing gear when down, tucked doors when up.
  if (state.gear > 0.05) {
    for (const side of [-1, 1]) {
      const gx = side * S * 0.34;
      const gy = S * 0.17 + state.gear * S * 0.13;
      ctx.strokeStyle = '#8fa2b2';
      ctx.lineWidth = S * 0.022;
      ctx.beginPath();
      ctx.moveTo(side * S * 0.3, S * 0.13);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      ctx.fillStyle = '#f0f4f7';
      ctx.beginPath();
      ctx.ellipse(gx, gy + S * 0.035, S * 0.045, S * 0.075, side * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e4572e';
      ctx.beginPath();
      ctx.ellipse(gx, gy + S * 0.06, S * 0.045, S * 0.032, side * 0.12, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#1c2632';
      ctx.beginPath();
      ctx.ellipse(gx, gy + S * 0.1, S * 0.03, S * 0.038, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#8fa2b2';
    ctx.lineWidth = S * 0.018;
    ctx.beginPath();
    ctx.moveTo(0, -S * 0.4);
    ctx.lineTo(0, -S * 0.4 + state.gear * S * 0.1);
    ctx.stroke();
    ctx.fillStyle = '#1c2632';
    ctx.beginPath();
    ctx.ellipse(0, -S * 0.4 + state.gear * S * 0.115, S * 0.026, S * 0.036, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nav lights with halos that strengthen as the light fades, plus the
  // white tail strobe and red anti-collision beacon.
  const haloStrength = 0.35 + theme.windowLit * 0.85;
  const lights = [
    { x: -S * 1.02, y: -S * 0.02, colour: '255,70,60' },
    { x: S * 1.02, y: -S * 0.02, colour: '80,255,150' },
    { x: 0, y: S * 0.52, colour: '255,255,255' },
  ];
  for (const light of lights) {
    const g = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, S * 0.14);
    g.addColorStop(0, `rgba(${light.colour},${haloStrength})`);
    g.addColorStop(1, `rgba(${light.colour},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(light.x, light.y, S * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(${light.colour},1)`;
    ctx.beginPath(); ctx.arc(light.x, light.y, S * 0.016, 0, Math.PI * 2); ctx.fill();
  }
  if (Math.sin(time * 6.2) > 0.72) {
    ctx.fillStyle = 'rgba(255,60,50,0.95)';
    ctx.beginPath(); ctx.arc(0, S * 0.1, S * 0.02, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Screen-space wingtip anchors so the caller can grow contrails.
  const tipOffset = (side) => ({
    x: cx + Math.cos(bank) * side * S * 1.0 - Math.sin(bank) * S * 0.05,
    y: cy + Math.sin(bank) * side * S * 1.0 + Math.cos(bank) * S * 0.05,
  });
  return { leftTip: tipOffset(-1), rightTip: tipOffset(1) };
}

// ---- cockpit -------------------------------------------------------------

function gaugeFace(ctx, x, y, r, label) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#2c3a4c');
  g.addColorStop(1, '#10161f');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(190,215,240,0.65)';
  ctx.lineWidth = Math.max(1.4, r * 0.045);
  ctx.stroke();
  ctx.fillStyle = 'rgba(220,238,255,0.9)';
  ctx.font = `700 ${r * 0.24}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.62);
}

function gaugeNeedle(ctx, x, y, r, angle, colour = '#ffd98a') {
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2, r * 0.07);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(angle) * r * 0.18, y - Math.sin(angle) * r * 0.18);
  ctx.lineTo(x + Math.cos(angle) * r * 0.78, y + Math.sin(angle) * r * 0.78);
  ctx.stroke();
  ctx.fillStyle = '#e8f2fa';
  ctx.beginPath(); ctx.arc(x, y, r * 0.1, 0, Math.PI * 2); ctx.fill();
}

function tickRing(ctx, x, y, r, count, from, to) {
  ctx.strokeStyle = 'rgba(220,238,255,0.8)';
  for (let i = 0; i <= count; i++) {
    const a = from + (to - from) * (i / count);
    const long = i % 5 === 0;
    ctx.lineWidth = long ? 2.2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * (long ? 0.76 : 0.84), y + Math.sin(a) * r * (long ? 0.76 : 0.84));
    ctx.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
}

// EFIS primary flight display: synthetic-vision horizon, flight director,
// speed and altitude tapes, heading strip and engine bars.
function drawEfis(ctx, x, y, w, h, state) {
  ctx.save();
  roundedRect(ctx, x, y, w, h, 14);
  ctx.clip();
  const horizonY = y + h * 0.52 + state.pitch * h * 0.85;
  ctx.save();
  ctx.translate(x + w / 2, horizonY);
  ctx.rotate(-state.roll);
  const skyG = ctx.createLinearGradient(0, -h, 0, 0);
  skyG.addColorStop(0, '#2e7fd6');
  skyG.addColorStop(1, '#9fd2f2');
  ctx.fillStyle = skyG;
  ctx.fillRect(-w, -h * 1.4, w * 2, h * 1.4);
  const gndG = ctx.createLinearGradient(0, 0, 0, h);
  gndG.addColorStop(0, '#8a6a44');
  gndG.addColorStop(1, '#5d4630');
  ctx.fillStyle = gndG;
  ctx.fillRect(-w, 0, w * 2, h * 1.4);
  // Synthetic terrain bumps on the ground half.
  ctx.fillStyle = 'rgba(90,140,80,0.55)';
  for (let i = 0; i < 7; i++) {
    const bx = -w * 0.8 + i * w * 0.27;
    ctx.beginPath();
    ctx.ellipse(bx, h * 0.16, w * 0.16, h * 0.1, 0, Math.PI, 0);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(w, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.4;
  for (const deg of [-20, -10, 10, 20]) {
    const ly = -deg * h * 0.011;
    ctx.beginPath();
    ctx.moveTo(-w * 0.16, ly);
    ctx.lineTo(w * 0.16, ly);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol and magenta flight director.
  ctx.strokeStyle = '#ffe45e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.3, y + h * 0.52);
  ctx.lineTo(x + w * 0.44, y + h * 0.52);
  ctx.lineTo(x + w * 0.44, y + h * 0.57);
  ctx.moveTo(x + w * 0.7, y + h * 0.52);
  ctx.lineTo(x + w * 0.56, y + h * 0.52);
  ctx.lineTo(x + w * 0.56, y + h * 0.57);
  ctx.stroke();
  ctx.strokeStyle = '#ff4fd8';
  ctx.lineWidth = 3;
  const fdY = y + h * 0.52 - Math.sin(state.time * 0.8) * 4;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, fdY - h * 0.09);
  ctx.lineTo(x + w * 0.5, fdY + h * 0.09);
  ctx.moveTo(x + w * 0.4, fdY);
  ctx.lineTo(x + w * 0.6, fdY);
  ctx.stroke();
  // Speed tape (left) and altitude tape (right).
  for (const side of [0, 1]) {
    const tx = side ? x + w * 0.845 : x + w * 0.045;
    const tw = w * 0.11;
    ctx.fillStyle = 'rgba(8,16,28,0.72)';
    ctx.fillRect(tx, y + h * 0.12, tw, h * 0.68);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = `700 ${h * 0.052}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const value = side ? state.alt * 3.28 : state.speed * 1.94;
    const step = side ? 200 : 20;
    for (let i = -3; i <= 3; i++) {
      const v = Math.round((value + i * step) / step) * step;
      const ty = y + h * 0.46 - i * h * 0.1 - ((value % step) / step) * h * 0.1;
      if (ty > y + h * 0.14 && ty < y + h * 0.78) ctx.fillText(String(Math.max(0, v)), tx + tw / 2, ty);
    }
    ctx.fillStyle = '#0a1420';
    roundedRect(ctx, tx - 2, y + h * 0.415, tw + 4, h * 0.095, 5);
    ctx.fill();
    ctx.strokeStyle = '#7ee2a8';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#7ee2a8';
    ctx.font = `800 ${h * 0.062}px system-ui, sans-serif`;
    ctx.fillText(String(Math.round(value)), tx + tw / 2, y + h * 0.485);
  }
  // Heading strip and engine bars.
  ctx.fillStyle = 'rgba(8,16,28,0.72)';
  ctx.fillRect(x + w * 0.24, y + h * 0.845, w * 0.52, h * 0.11);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = `800 ${h * 0.07}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const hdg = Math.round(((state.heading * 180 / Math.PI) % 360 + 360) % 360);
  ctx.fillText(`${String(hdg).padStart(3, '0')}°`, x + w / 2, y + h * 0.925);
  const bars = [['RPM', state.throttle], ['MAP', 0.35 + state.throttle * 0.6], ['FF', state.throttle * 0.9]];
  bars.forEach(([label, v], i) => {
    const bx = x + w * 0.845;
    const by = y + h * (0.845 + i * 0.045);
    ctx.fillStyle = 'rgba(220,238,255,0.85)';
    ctx.font = `700 ${h * 0.036}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(label, bx, by + h * 0.032);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(bx + w * 0.045, by, w * 0.07, h * 0.032);
    ctx.fillStyle = v > 0.92 ? '#ffb84d' : '#7ee2a8';
    ctx.fillRect(bx + w * 0.045, by, w * 0.07 * Math.min(1, v), h * 0.032);
  });
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,200,235,0.7)';
  ctx.lineWidth = 2;
  roundedRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

// Moving-map GPS: island outlines, course line, range rings, aircraft.
function drawGps(ctx, x, y, w, h, state, assets) {
  ctx.save();
  roundedRect(ctx, x, y, w, h, 12);
  ctx.clip();
  ctx.fillStyle = '#0d2c46';
  ctx.fillRect(x, y, w, h);
  const scale = Math.min(w, h) / 5600;
  const toMap = (wx, wz) => ({
    x: x + w / 2 + (wx - state.x) * scale,
    y: y + h / 2 + (wz - state.z) * scale,
  });
  ctx.strokeStyle = 'rgba(140,200,240,0.28)';
  ctx.lineWidth = 1;
  for (const r of [0.25, 0.5, 0.75]) {
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const isl of assets.islands) {
    const p = toMap(isl.x, isl.z);
    ctx.fillStyle = 'rgba(84,160,96,0.85)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, isl.r * scale * 0.72, isl.r * scale * 0.62, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(238,220,170,0.9)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, isl.r * scale * 0.78, isl.r * scale * 0.67, 0.4, 0, Math.PI * 2);
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  // Course line through the rings with the live one highlighted.
  ctx.strokeStyle = 'rgba(255,210,110,0.75)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 4]);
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
    ctx.fillStyle = live ? '#ffc440' : 'rgba(160,230,245,0.8)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, live ? 5 : 3, 0, Math.PI * 2);
    ctx.fill();
  });
  // Runway strip and aircraft symbol.
  const rwA = toMap(-260, 670);
  const rwB = toMap(-260, 1290);
  ctx.strokeStyle = '#f2f6fa';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(rwA.x, rwA.y); ctx.lineTo(rwB.x, rwB.y); ctx.stroke();
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(state.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(8, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(220,240,255,0.92)';
  ctx.font = `700 ${h * 0.075}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('GPS · SOLSTICE', x + 10, y + h * 0.11);
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,200,235,0.7)';
  ctx.lineWidth = 2;
  roundedRect(ctx, x, y, w, h, 12);
  ctx.stroke();
}

// Full cockpit: glareshield, EFIS, six-pack, GPS, annunciators, yoke and
// the three-lever throttle quadrant, with windshield pillars and glass
// reflections over the outside view.
export function drawCockpit(ctx, state, theme, assets, w, h) {
  const panelY = h * 0.6;
  // Windshield pillars and centre post.
  ctx.fillStyle = '#1a2432';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + side * w * 0.5, 0);
    ctx.lineTo(w / 2 + side * w * 0.42, 0);
    ctx.lineTo(w / 2 + side * w * 0.34, panelY);
    ctx.lineTo(w / 2 + side * w * 0.5, panelY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(w / 2 - 5, 0, 10, panelY * 0.32);
  // Glass reflections.
  ctx.fillStyle = 'rgba(210,238,255,0.07)';
  ctx.beginPath();
  ctx.moveTo(w * 0.16, 0);
  ctx.lineTo(w * 0.34, 0);
  ctx.lineTo(w * 0.2, panelY);
  ctx.lineTo(w * 0.08, panelY);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.68, 0);
  ctx.lineTo(w * 0.78, 0);
  ctx.lineTo(w * 0.66, panelY);
  ctx.lineTo(w * 0.6, panelY);
  ctx.closePath();
  ctx.fill();

  // Glareshield and panel body with a stitched leather top edge.
  const panelGrad = ctx.createLinearGradient(0, panelY, 0, h);
  panelGrad.addColorStop(0, '#2a3646');
  panelGrad.addColorStop(0.12, '#1d2836');
  panelGrad.addColorStop(1, '#121a26');
  ctx.fillStyle = panelGrad;
  ctx.beginPath();
  ctx.moveTo(0, panelY + h * 0.035);
  ctx.quadraticCurveTo(w / 2, panelY - h * 0.045, w, panelY + h * 0.035);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,150,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(0, panelY + h * 0.045);
  ctx.quadraticCurveTo(w / 2, panelY - h * 0.035, w, panelY + h * 0.045);
  ctx.stroke();
  ctx.setLineDash([]);

  const unit = Math.min(w, h);
  drawEfis(ctx, w * 0.055, panelY + h * 0.045, w * 0.335, h * 0.325, state);
  drawGps(ctx, w * 0.715, panelY + h * 0.045, w * 0.235, h * 0.325, state, assets);

  // Six-pack between the screens.
  const gx = [w * 0.465, w * 0.565, w * 0.665];
  const gy = [panelY + h * 0.115, panelY + h * 0.275];
  const gr = unit * 0.062;
  const speedKt = state.speed * 1.94;
  gaugeFace(ctx, gx[0], gy[0], gr, 'KT');
  tickRing(ctx, gx[0], gy[0], gr, 20, Math.PI * 0.75, Math.PI * 2.25);
  gaugeNeedle(ctx, gx[0], gy[0], gr, Math.PI * 0.75 + Math.min(1, speedKt / 200) * Math.PI * 1.5);
  // Attitude indicator.
  gaugeFace(ctx, gx[1], gy[0], gr, 'ATT');
  ctx.save();
  ctx.beginPath(); ctx.arc(gx[1], gy[0], gr * 0.92, 0, Math.PI * 2); ctx.clip();
  ctx.translate(gx[1], gy[0] + state.pitch * gr * 1.6);
  ctx.rotate(-state.roll);
  ctx.fillStyle = '#3a8fd6';
  ctx.fillRect(-gr, -gr * 1.6, gr * 2, gr * 1.6);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-gr, 0, gr * 2, gr * 1.6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-gr, 0); ctx.lineTo(gr, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffe45e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(gx[1] - gr * 0.55, gy[0]);
  ctx.lineTo(gx[1] - gr * 0.16, gy[0]);
  ctx.moveTo(gx[1] + gr * 0.16, gy[0]);
  ctx.lineTo(gx[1] + gr * 0.55, gy[0]);
  ctx.stroke();
  gaugeFace(ctx, gx[2], gy[0], gr, 'ALT');
  tickRing(ctx, gx[2], gy[0], gr, 20, -Math.PI / 2, Math.PI * 1.5);
  gaugeNeedle(ctx, gx[2], gy[0], gr, -Math.PI / 2 + ((state.alt * 3.28) % 1000) / 1000 * Math.PI * 2);
  gaugeFace(ctx, gx[0], gy[1], gr, 'HDG');
  tickRing(ctx, gx[0], gy[1], gr, 36, 0, Math.PI * 2);
  gaugeNeedle(ctx, gx[0], gy[1], gr, -Math.PI / 2 + state.heading, '#7ee2a8');
  gaugeFace(ctx, gx[1], gy[1], gr, 'VS');
  tickRing(ctx, gx[1], gy[1], gr, 20, Math.PI * 0.75, Math.PI * 2.25);
  gaugeNeedle(ctx, gx[1], gy[1], gr, Math.PI * 1.5 + Math.max(-1, Math.min(1, state.vspeed / 12)) * Math.PI * 0.7);
  gaugeFace(ctx, gx[2], gy[1], gr, 'RPM');
  tickRing(ctx, gx[2], gy[1], gr, 20, Math.PI * 0.75, Math.PI * 2.25);
  gaugeNeedle(ctx, gx[2], gy[1], gr, Math.PI * 0.75 + state.throttle * Math.PI * 1.5, '#ffb84d');

  // Annunciator lamps above the six-pack.
  const lamps = [
    ['GEAR', state.gear > 0.9, '#7ee2a8'],
    ['FLAP', state.flaps > 0.1, '#ffd98a'],
    ['STALL', state.stallWarn, '#ff6a5e'],
    ['CARGO', state.sortie.phase === 'cargo', '#ffc440'],
  ];
  lamps.forEach(([label, on, colour], i) => {
    const lx = w * 0.435 + i * w * 0.068;
    ctx.fillStyle = on ? colour : 'rgba(120,140,165,0.3)';
    roundedRect(ctx, lx, panelY + h * 0.012, w * 0.06, h * 0.032, 4);
    ctx.fill();
    ctx.fillStyle = on ? '#14202e' : 'rgba(200,220,240,0.55)';
    ctx.font = `800 ${h * 0.02}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, lx + w * 0.03, panelY + h * 0.034);
  });

  // Yoke, turning with roll input.
  ctx.save();
  ctx.translate(w * 0.5, h * 1.02);
  ctx.rotate(state.rollInput * 0.55);
  ctx.strokeStyle = '#0e141e';
  ctx.lineWidth = unit * 0.028;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, unit * 0.17, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.strokeStyle = '#39485e';
  ctx.lineWidth = unit * 0.016;
  ctx.beginPath();
  ctx.arc(0, 0, unit * 0.17, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.fillStyle = '#1d2836';
  ctx.beginPath(); ctx.arc(0, -unit * 0.17, unit * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.font = `800 ${unit * 0.032}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('S9', 0, -unit * 0.158);
  ctx.restore();

  // Three-lever throttle quadrant, lower right of the panel.
  const qx = w * 0.86;
  const qy = panelY + h * 0.3;
  ctx.fillStyle = '#0e141e';
  roundedRect(ctx, qx - w * 0.045, qy - h * 0.02, w * 0.11, h * 0.1, 8);
  ctx.fill();
  const levers = [
    { label: 'THR', v: state.throttle, colour: '#1c2632' },
    { label: 'PROP', v: 0.72, colour: '#2e5f9e' },
    { label: 'MIX', v: 0.85, colour: '#c8452e' },
  ];
  levers.forEach((lever, i) => {
    const lx = qx - w * 0.026 + i * w * 0.032;
    const topY = qy - lever.v * h * 0.055;
    ctx.strokeStyle = '#9fb4c8';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(lx, qy + h * 0.045);
    ctx.lineTo(lx, topY);
    ctx.stroke();
    ctx.fillStyle = lever.colour;
    ctx.beginPath(); ctx.arc(lx, topY, unit * 0.017, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(220,238,255,0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(220,238,255,0.85)';
    ctx.font = `700 ${h * 0.017}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(lever.label, lx, qy + h * 0.072);
  });
}
