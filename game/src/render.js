// Golden Hour Fishing — all artwork is drawn here with Canvas paths:
// sky, sun, hills, lighthouse, pier, the fisher, water, fish and UI panels.
// No image assets, nothing copied: every shape is original code.

import { VIEW } from './config.js';

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function panel(g, x, y, w, h, alpha = 0.88) {
  g.save();
  g.shadowColor = 'rgba(10,20,40,0.45)';
  g.shadowBlur = 24;
  g.shadowOffsetY = 8;
  roundRect(g, x, y, w, h, 18);
  g.fillStyle = `rgba(16,32,52,${alpha})`;
  g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = 'rgba(255,209,102,0.55)';
  g.lineWidth = 2;
  g.stroke();
  g.restore();
}

export function drawButton(g, b, hover, t) {
  const pulse = b.primary ? 0.5 + 0.5 * Math.sin(t * 3) : 0;
  g.save();
  g.shadowColor = 'rgba(10,20,40,0.4)';
  g.shadowBlur = 12;
  g.shadowOffsetY = 4;
  roundRect(g, b.x, b.y, b.w, b.h, 14);
  g.fillStyle = b.disabled ? 'rgba(70,84,104,0.85)'
    : b.primary ? `rgb(${240 + pulse * 15},${164 + pulse * 20},60)`
    : hover ? 'rgba(58,96,138,0.95)' : 'rgba(34,62,92,0.92)';
  g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = b.primary ? '#ffe3ae' : 'rgba(180,215,245,0.6)';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = b.disabled ? '#aebfd2' : b.primary ? '#3a2408' : '#eaf4ff';
  g.font = `700 ${b.font ?? 21}px "Segoe UI", system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  g.restore();
}

function lerpColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// Sky colours drift from dawn through noon to dusk as the day clock runs.
function skyAt(spot, dayT) {
  const noon = ['#3a7bd5', '#8ec9e8', '#e8f6ff'];
  const dusk = ['#2c2a5e', '#c95d7b', '#ffb36b'];
  if (dayT < 0.45) {
    const t = dayT / 0.45;
    return spot.sky.map((c, i) => lerpColor(c, noon[i], t * 0.85));
  }
  const t = (dayT - 0.45) / 0.55;
  return noon.map((c, i) => lerpColor(c, dusk[i], Math.pow(t, 1.4)));
}

export function drawSky(g, s, t) {
  const { w, waterY } = VIEW;
  const cols = skyAt(s.spot, s.dayT);
  const grad = g.createLinearGradient(0, 0, 0, waterY);
  grad.addColorStop(0, cols[0]);
  grad.addColorStop(0.62, cols[1]);
  grad.addColorStop(1, cols[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, waterY + 2);

  // Sun travels an arc; low and huge at both ends of the day.
  const sunX = 180 + s.dayT * (w - 360);
  const sunY = waterY - 60 - Math.sin(Math.PI * Math.min(1, s.dayT * 1.06)) * 300;
  const glow = g.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,224,150,0.85)');
  glow.addColorStop(0.35, 'rgba(255,190,110,0.35)');
  glow.addColorStop(1, 'rgba(255,180,100,0)');
  g.fillStyle = glow;
  g.fillRect(sunX - 280, sunY - 280, 560, 560);
  g.beginPath();
  g.arc(sunX, sunY, 44, 0, Math.PI * 2);
  g.fillStyle = s.spot.sun;
  g.fill();
  s.sunPos = { x: sunX, y: sunY };

  // Clouds drift and wrap.
  g.fillStyle = 'rgba(255,255,255,0.75)';
  for (const c of s.clouds) {
    const x = ((c.x + t * c.speed) % (w + 360)) - 180;
    drawCloud(g, x, c.y, c.scale, s.weather.id === 'rain' ? 0.55 : 0.8);
  }

  // Distant hills, two layers.
  drawHills(g, s.spot.hill, 0.55, waterY - 118, 46, 0.004, 1.7);
  drawHills(g, s.spot.hill, 0.85, waterY - 64, 34, 0.006, 4.2);
  drawLighthouse(g, 1128, waterY - 58, t, s.dayT);
  drawBirds(g, s, t);
}

function drawCloud(g, x, y, scale, alpha) {
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = '#ffffff';
  const blobs = [[0, 0, 46], [42, 8, 34], [-44, 10, 32], [14, -16, 36], [-16, -12, 30]];
  g.beginPath();
  for (const [dx, dy, r] of blobs) {
    g.moveTo(x + (dx + r) * scale, y + dy * scale);
    g.arc(x + dx * scale, y + dy * scale, r * scale, 0, Math.PI * 2);
  }
  g.fill();
  g.restore();
}

function drawHills(g, color, alpha, baseY, amp, freq, phase) {
  const { w, waterY } = VIEW;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, waterY);
  for (let x = 0; x <= w; x += 16) {
    const y = baseY - Math.sin(x * freq + phase) * amp - Math.sin(x * freq * 2.7 + phase * 2) * amp * 0.35;
    g.lineTo(x, y);
  }
  g.lineTo(w, waterY);
  g.closePath();
  g.fill();
  g.restore();
}

function drawLighthouse(g, x, baseY, t, dayT) {
  g.save();
  // Rocky islet.
  g.fillStyle = '#42506b';
  g.beginPath();
  g.ellipse(x, baseY + 6, 74, 18, 0, 0, Math.PI * 2);
  g.fill();
  // Striped tower.
  for (let i = 0; i < 5; i++) {
    const y = baseY - i * 30;
    const half = 21 - i * 2.2;
    g.fillStyle = i % 2 ? '#e4572e' : '#f6f0e6';
    g.beginPath();
    g.moveTo(x - half, y);
    g.lineTo(x + half, y);
    g.lineTo(x + half + 2.2, y - 30);
    g.lineTo(x - half - 2.2, y - 30);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#2c3a52';
  g.fillRect(x - 15, baseY - 168, 30, 20);
  g.beginPath();
  g.moveTo(x - 20, baseY - 168);
  g.lineTo(x, baseY - 192);
  g.lineTo(x + 20, baseY - 168);
  g.closePath();
  g.fill();
  // Lamp + rotating beam as dusk falls.
  const lampY = baseY - 158;
  g.beginPath();
  g.arc(x, lampY, 8, 0, Math.PI * 2);
  g.fillStyle = '#ffe9a8';
  g.fill();
  const beamAlpha = Math.max(0, (dayT - 0.55) / 0.45) * 0.32;
  if (beamAlpha > 0.01) {
    const ang = Math.sin(t * 0.5) * 0.5 + Math.PI;
    const grad = g.createLinearGradient(x, lampY, x + Math.cos(ang) * 420, lampY + Math.sin(ang) * 420);
    grad.addColorStop(0, `rgba(255,233,168,${beamAlpha})`);
    grad.addColorStop(1, 'rgba(255,233,168,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x, lampY);
    g.lineTo(x + Math.cos(ang - 0.09) * 440, lampY + Math.sin(ang - 0.09) * 440);
    g.lineTo(x + Math.cos(ang + 0.09) * 440, lampY + Math.sin(ang + 0.09) * 440);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function drawBirds(g, s, t) {
  g.save();
  g.strokeStyle = 'rgba(30,45,70,0.75)';
  g.lineWidth = 2.4;
  g.lineCap = 'round';
  for (const b of s.birds) {
    const x = ((b.x + t * b.speed) % (VIEW.w + 240)) - 120;
    const y = b.y + Math.sin(t * 1.3 + b.phase) * 7;
    const flap = Math.sin(t * 7 + b.phase) * 6;
    g.beginPath();
    g.moveTo(x - 13, y + flap);
    g.quadraticCurveTo(x - 4, y - 4, x, y);
    g.quadraticCurveTo(x + 4, y - 4, x + 13, y + flap);
    g.stroke();
  }
  g.restore();
}

export function drawWater(g, s, t) {
  const { w, h, waterY } = VIEW;
  const grad = g.createLinearGradient(0, waterY, 0, h);
  grad.addColorStop(0, s.spot.water[0]);
  grad.addColorStop(1, s.spot.water[1]);
  g.fillStyle = grad;
  g.fillRect(0, waterY, w, h - waterY);

  // Sun glitter path.
  if (s.sunPos) {
    g.save();
    g.globalAlpha = 0.5;
    for (let i = 0; i < 46; i++) {
      const y = waterY + 8 + i * 7;
      const spread = 26 + i * 3.4;
      const x = s.sunPos.x + Math.sin(i * 12.9898 + Math.floor(t * 2.2) * 3.7) * spread;
      const len = 12 + ((i * 37) % 26);
      g.fillStyle = i % 3 ? 'rgba(255,214,140,0.5)' : 'rgba(255,240,200,0.75)';
      roundRect(g, x - len / 2, y, len, 3, 2);
      g.fill();
    }
    g.restore();
  }

  // Rolling wave lines.
  g.save();
  for (let row = 0; row < 7; row++) {
    const y = waterY + 16 + row * 44;
    g.strokeStyle = `rgba(255,255,255,${0.16 - row * 0.014})`;
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x <= w; x += 14) {
      const yy = y + Math.sin(x * 0.018 + t * (1.1 + row * 0.12) + row * 1.7) * 3.2;
      if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
    }
    g.stroke();
  }
  g.restore();

  // Underwater fish shadows cruising by.
  for (const f of s.shadows) drawFishShadow(g, f, t);

  // Surface sparkle near the bobber and bite ripples.
  for (const r of s.ripples) {
    const age = (t - r.born) / r.life;
    if (age < 0 || age > 1) continue;
    g.save();
    g.globalAlpha = (1 - age) * 0.65;
    g.strokeStyle = '#eaf7ff';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(r.x, r.y, 8 + age * r.max, (8 + age * r.max) * 0.28, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  if (s.weather.id === 'rain') drawRain(g, t);
  if (s.spot.id === 'lake') drawMist(g, t);
}

function drawRain(g, t) {
  g.save();
  g.strokeStyle = 'rgba(200,225,255,0.45)';
  g.lineWidth = 1.6;
  g.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = ((i * 173 + t * 620) % (VIEW.w + 80)) - 40;
    const y = ((i * 291 + t * 980) % VIEW.h);
    g.moveTo(x, y);
    g.lineTo(x - 7, y + 22);
  }
  g.stroke();
  g.restore();
}

function drawMist(g, t) {
  g.save();
  for (let i = 0; i < 5; i++) {
    const y = VIEW.waterY - 26 + i * 22;
    const x = ((i * 380 + t * (9 + i * 3)) % (VIEW.w + 700)) - 350;
    const grad = g.createRadialGradient(x, y, 10, x, y, 330);
    grad.addColorStop(0, 'rgba(240,248,250,0.20)');
    grad.addColorStop(1, 'rgba(240,248,250,0)');
    g.fillStyle = grad;
    g.fillRect(x - 340, y - 60, 680, 120);
  }
  g.restore();
}

function drawFishShadow(g, f, t) {
  const x = f.x + Math.sin(t * f.wobble + f.phase) * 6;
  const y = f.y + Math.sin(t * 0.9 + f.phase) * 5;
  g.save();
  g.translate(x, y);
  g.scale(f.dir, 1);
  g.globalAlpha = f.alpha;
  g.fillStyle = '#0d2c3f';
  fishSilhouette(g, f.len, Math.sin(t * 6 + f.phase) * 0.16);
  g.restore();
}

// One fish outline, reused for shadows, the hooked fish and catch cards.
export function fishSilhouette(g, len, tailSwing = 0) {
  const hgt = len * 0.42;
  g.beginPath();
  g.moveTo(len * 0.5, 0);
  g.quadraticCurveTo(len * 0.18, -hgt * 0.62, -len * 0.28, -hgt * 0.3);
  g.quadraticCurveTo(-len * 0.42, -hgt * 0.12, -len * 0.4, 0);
  g.quadraticCurveTo(-len * 0.42, hgt * 0.12, -len * 0.28, hgt * 0.3);
  g.quadraticCurveTo(len * 0.18, hgt * 0.62, len * 0.5, 0);
  g.closePath();
  g.fill();
  // Tail fin.
  g.save();
  g.translate(-len * 0.38, 0);
  g.rotate(tailSwing);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(-len * 0.3, -hgt * 0.52);
  g.quadraticCurveTo(-len * 0.2, 0, -len * 0.3, hgt * 0.52);
  g.closePath();
  g.fill();
  g.restore();
}

export function drawFish(g, x, y, len, species, dir = 1, flop = 0, t = 0) {
  const hgt = len * 0.42;
  g.save();
  g.translate(x, y);
  g.scale(dir, 1);
  g.rotate(flop);
  if (species.pattern === 'glow') {
    const glow = g.createRadialGradient(0, 0, 4, 0, 0, len * 0.85);
    glow.addColorStop(0, 'rgba(255,201,60,0.55)');
    glow.addColorStop(1, 'rgba(255,201,60,0)');
    g.fillStyle = glow;
    g.fillRect(-len, -len * 0.7, len * 2, len * 1.4);
  }
  // Tail + fins behind the body.
  g.fillStyle = species.fin;
  g.save();
  g.translate(-len * 0.36, 0);
  g.rotate(Math.sin(t * 9) * 0.22);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(-len * 0.32, -hgt * 0.58);
  g.quadraticCurveTo(-len * 0.18, 0, -len * 0.32, hgt * 0.58);
  g.closePath();
  g.fill();
  g.restore();
  g.beginPath(); // dorsal fin
  g.moveTo(-len * 0.12, -hgt * 0.42);
  g.quadraticCurveTo(len * 0.08, -hgt * 0.85, len * 0.24, -hgt * 0.4);
  g.quadraticCurveTo(len * 0.04, -hgt * 0.3, -len * 0.12, -hgt * 0.42);
  g.fill();
  // Body with a two-tone gradient.
  const grad = g.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, species.body);
  grad.addColorStop(0.62, species.body);
  grad.addColorStop(1, species.belly);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(len * 0.5, 0);
  g.quadraticCurveTo(len * 0.2, -hgt * 0.64, -len * 0.26, -hgt * 0.32);
  g.quadraticCurveTo(-len * 0.42, -hgt * 0.1, -len * 0.4, 0);
  g.quadraticCurveTo(-len * 0.42, hgt * 0.1, -len * 0.26, hgt * 0.32);
  g.quadraticCurveTo(len * 0.2, hgt * 0.64, len * 0.5, 0);
  g.closePath();
  g.fill();
  // Patterns, clipped to the body.
  g.save();
  g.clip();
  g.globalAlpha = 0.5;
  g.fillStyle = species.fin;
  if (species.pattern === 'bars') {
    for (let i = 0; i < 4; i++) g.fillRect(-len * 0.22 + i * len * 0.15, -hgt * 0.6, len * 0.055, hgt * 1.2);
  } else if (species.pattern === 'stripe') {
    g.fillRect(-len * 0.45, -hgt * 0.09, len * 0.95, hgt * 0.18);
  } else if (species.pattern === 'spots') {
    for (let i = 0; i < 14; i++) {
      const px = -len * 0.32 + ((i * 47) % 70) / 100 * len;
      const py = -hgt * 0.36 + ((i * 29) % 60) / 100 * hgt;
      g.beginPath(); g.arc(px, py, len * 0.028, 0, Math.PI * 2); g.fill();
    }
  } else if (species.pattern === 'patches') {
    g.fillStyle = '#e4572e';
    for (const [px, py, r] of [[-0.18, -0.14, 0.13], [0.1, 0.12, 0.16], [0.3, -0.18, 0.1]]) {
      g.beginPath(); g.ellipse(len * px, hgt * py, len * r, hgt * r * 1.5, 0.4, 0, Math.PI * 2); g.fill();
    }
  } else if (species.pattern === 'scales') {
    g.strokeStyle = species.fin;
    g.lineWidth = 1.6;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 6; col++) {
        g.beginPath();
        g.arc(-len * 0.28 + col * len * 0.12 + (row % 2) * len * 0.06, -hgt * 0.3 + row * hgt * 0.3, len * 0.07, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      }
    }
  }
  g.restore();
  // Pectoral fin, gill, eye, mouth.
  g.fillStyle = species.fin;
  g.beginPath();
  g.ellipse(len * 0.1, hgt * 0.2, len * 0.11, hgt * 0.16, 0.7, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(20,35,55,0.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(len * 0.26, 0, hgt * 0.34, -1.1, 1.1);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(len * 0.36, -hgt * 0.14, len * 0.045, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#16283e';
  g.beginPath(); g.arc(len * 0.375, -hgt * 0.14, len * 0.026, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(20,35,55,0.55)';
  g.beginPath();
  g.arc(len * 0.46, hgt * 0.08, len * 0.045, 0.4, 2.2);
  g.stroke();
  if (species.whiskers) {
    g.strokeStyle = species.fin;
    g.lineWidth = 2.4;
    for (const sgn of [-1, 1]) {
      g.beginPath();
      g.moveTo(len * 0.47, hgt * 0.1 * sgn);
      g.quadraticCurveTo(len * 0.66, hgt * 0.3 * sgn, len * 0.6, hgt * 0.55 * sgn);
      g.stroke();
    }
  }
  if (species.bill) {
    g.fillStyle = species.fin;
    g.beginPath();
    g.moveTo(len * 0.48, -hgt * 0.05);
    g.lineTo(len * 0.86, 0);
    g.lineTo(len * 0.48, hgt * 0.07);
    g.closePath();
    g.fill();
  }
  g.restore();
}

export function drawPier(g, s, t) {
  const deckY = VIEW.waterY - 16;
  // Posts going into the water.
  g.fillStyle = '#4a3826';
  for (const x of [36, 150, 264, 378]) g.fillRect(x, deckY, 17, 150);
  g.fillStyle = 'rgba(0,0,0,0.18)';
  for (const x of [36, 150, 264, 378]) g.fillRect(x + 11, deckY, 6, 150);
  // Deck planks with warm sunset light.
  const grad = g.createLinearGradient(0, deckY - 14, 0, deckY + 14);
  grad.addColorStop(0, '#a9764a');
  grad.addColorStop(1, '#7a5230');
  g.fillStyle = grad;
  g.fillRect(0, deckY - 13, 448, 26);
  g.strokeStyle = 'rgba(60,38,18,0.55)';
  g.lineWidth = 2;
  for (let x = 28; x < 448; x += 42) {
    g.beginPath(); g.moveTo(x, deckY - 13); g.lineTo(x, deckY + 13); g.stroke();
  }
  g.fillStyle = 'rgba(255,205,140,0.35)';
  g.fillRect(0, deckY - 13, 448, 4);
  // Tackle box, bucket and a lantern that glows toward dusk.
  g.fillStyle = '#c94f38';
  roundRect(g, 66, deckY - 48, 64, 36, 6); g.fill();
  g.fillStyle = '#a53e2b';
  g.fillRect(66, deckY - 48, 64, 10);
  g.strokeStyle = '#7c2d1e';
  g.lineWidth = 4;
  g.beginPath(); g.arc(98, deckY - 50, 17, Math.PI, 0); g.stroke();
  g.fillStyle = '#5d7d99';
  g.beginPath();
  g.moveTo(150, deckY - 40); g.lineTo(188, deckY - 40); g.lineTo(182, deckY - 12); g.lineTo(156, deckY - 12);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillRect(152, deckY - 40, 34, 5);
  const lanternGlow = 0.25 + s.dayT * 0.75;
  const lg = g.createRadialGradient(414, deckY - 66, 4, 414, deckY - 66, 90);
  lg.addColorStop(0, `rgba(255,214,140,${0.55 * lanternGlow})`);
  lg.addColorStop(1, 'rgba(255,214,140,0)');
  g.fillStyle = lg;
  g.fillRect(320, deckY - 160, 190, 190);
  g.fillStyle = '#33455e';
  g.fillRect(410, deckY - 58, 5, 46);
  roundRect(g, 400, deckY - 84, 26, 30, 5);
  g.fillStyle = '#2c3a52'; g.fill();
  roundRect(g, 404, deckY - 80, 18, 22, 4);
  g.fillStyle = `rgba(255,222,150,${0.55 + lanternGlow * 0.45})`; g.fill();
  // Reeds at the pier foot.
  g.strokeStyle = '#3f7a52';
  g.lineWidth = 3.4;
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x = 452 + i * 13;
    const sway = Math.sin(t * 1.4 + i * 1.3) * 6;
    g.beginPath();
    g.moveTo(x, VIEW.waterY + 46);
    g.quadraticCurveTo(x + sway * 0.4, VIEW.waterY - 6, x + sway, VIEW.waterY - 44 - (i % 3) * 13);
    g.stroke();
  }
}

// The fisher: a warm, simple character. `pose` bends the rod and arms:
// rodAngle in radians, lean 0..1, reelSpin for the handle.
export function drawFisher(g, s, t) {
  const x = 300;
  const deckY = VIEW.waterY - 29;
  const bob = Math.sin(t * 1.6) * 1.6;
  const lean = s.lean ?? 0;
  g.save();
  g.translate(x, deckY + bob * 0.3);
  // Shadow.
  g.fillStyle = 'rgba(40,24,10,0.3)';
  g.beginPath(); g.ellipse(4, 17, 44, 8, 0, 0, Math.PI * 2); g.fill();
  // Legs and boots.
  g.strokeStyle = '#3d5a80';
  g.lineWidth = 15;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(-4, -52); g.lineTo(-16, 8); g.stroke();
  g.beginPath(); g.moveTo(8, -52); g.lineTo(24 + lean * 8, 8); g.stroke();
  g.fillStyle = '#5a4030';
  roundRect(g, -30, 4, 28, 11, 5); g.fill();
  roundRect(g, 14 + lean * 8, 4, 30, 11, 5); g.fill();
  // Torso: mustard sweater, leaning into the fight.
  g.save();
  g.translate(2, -52);
  g.rotate(lean * 0.16);
  const grad = g.createLinearGradient(0, -64, 0, 4);
  grad.addColorStop(0, '#f0a840');
  grad.addColorStop(1, '#d97f26');
  g.fillStyle = grad;
  roundRect(g, -21, -66, 44, 70, 16); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.fillRect(-21, -30, 44, 7);
  // Head, hair bun, smiling face.
  g.fillStyle = '#f2c49b';
  g.beginPath(); g.arc(4, -84, 19, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#5a3a26';
  g.beginPath(); g.arc(-2, -94, 19, Math.PI * 0.95, Math.PI * 2.05); g.fill();
  g.beginPath(); g.arc(-16, -100, 9, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#33455e';
  g.beginPath(); g.arc(13, -84, 2.6, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#a85f3a';
  g.lineWidth = 2.2;
  g.beginPath(); g.arc(13, -76, 6, 0.25, 1.9); g.stroke();
  g.fillStyle = 'rgba(240,130,110,0.5)';
  g.beginPath(); g.arc(17, -77, 4.6, 0, Math.PI * 2); g.fill();
  // Straw hat.
  g.fillStyle = '#f2d492';
  g.beginPath(); g.ellipse(3, -98, 31, 8, -0.06, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(1, -104, 18, 11, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#c94f38';
  g.fillRect(-17, -103, 36, 5);
  g.restore();

  // Arms + rod. Rod butt near the hands, tip from the pose angle and bend.
  const handX = 34 + lean * 10;
  const handY = -88 + bob;
  const rodLen = 300;
  const ang = s.rodAngle;
  const bend = s.rodBend ?? 0;
  const tipX = handX + Math.cos(ang) * rodLen;
  const tipY = handY + Math.sin(ang) * rodLen + bend * 90;
  const midX = handX + Math.cos(ang) * rodLen * 0.55;
  const midY = handY + Math.sin(ang) * rodLen * 0.55 + bend * 26;
  g.strokeStyle = '#d97f26';
  g.lineWidth = 13;
  g.beginPath(); g.moveTo(14, -102 + bob); g.quadraticCurveTo(30, -94 + bob, handX, handY); g.stroke();
  g.beginPath(); g.moveTo(6, -98 + bob); g.quadraticCurveTo(18, -80 + bob, handX - 14, handY + 12); g.stroke();
  g.fillStyle = '#f2c49b';
  g.beginPath(); g.arc(handX, handY, 8, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(handX - 14, handY + 12, 7.4, 0, Math.PI * 2); g.fill();
  // Rod blank, guides, reel.
  g.strokeStyle = '#6b4a2f';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(handX - Math.cos(ang) * 34, handY - Math.sin(ang) * 34);
  g.lineTo(handX, handY);
  g.stroke();
  g.strokeStyle = '#2e6f6a';
  g.lineWidth = 4.6;
  g.beginPath();
  g.moveTo(handX, handY);
  g.quadraticCurveTo(midX, midY, tipX, tipY);
  g.stroke();
  g.strokeStyle = 'rgba(220,235,245,0.8)';
  g.lineWidth = 1.6;
  for (const f of [0.35, 0.6, 0.85, 1]) {
    const px = handX + (tipX - handX) * f;
    const py = handY + (tipY - handY) * f + Math.sin(f * Math.PI) * bend * 12;
    g.beginPath(); g.arc(px, py + 4, 3.4, 0, Math.PI * 2); g.stroke();
  }
  const reelX = handX - 6;
  const reelY = handY + 17;
  g.fillStyle = '#33455e';
  g.beginPath(); g.arc(reelX, reelY, 11, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffd166';
  g.beginPath(); g.arc(reelX, reelY, 5, 0, Math.PI * 2); g.fill();
  const spin = s.reelSpin ?? 0;
  g.strokeStyle = '#33455e';
  g.lineWidth = 3.4;
  g.beginPath();
  g.moveTo(reelX, reelY);
  g.lineTo(reelX + Math.cos(spin) * 17, reelY + Math.sin(spin) * 17);
  g.stroke();
  g.fillStyle = '#c94f38';
  g.beginPath();
  g.arc(reelX + Math.cos(spin) * 19, reelY + Math.sin(spin) * 19, 4.6, 0, Math.PI * 2);
  g.fill();
  g.restore();
  return { tipX: x + tipX, tipY: deckY + tipY };
}

export function drawBobber(g, x, y, t, bite) {
  const dip = bite ? Math.sin(t * 26) * 4 + 5 : Math.sin(t * 2.4 + x * 0.02) * 2.4;
  g.save();
  g.translate(x, y + dip);
  g.fillStyle = '#f6f0e6';
  g.beginPath(); g.arc(0, 0, 10, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e4572e';
  g.beginPath(); g.arc(0, 0, 10, Math.PI, 0); g.fill();
  g.fillRect(-1.6, -21, 3.2, 12);
  g.beginPath(); g.arc(0, -22, 3.6, 0, Math.PI * 2); g.fill();
  g.restore();
  return y + dip;
}

export function drawParticles(g, particles, t) {
  for (const p of particles) {
    const age = t - p.born;
    if (age < 0 || age > p.life) continue;
    const k = age / p.life;
    g.save();
    g.globalAlpha = (1 - k) * (p.alpha ?? 1);
    g.fillStyle = p.color;
    const x = p.x + p.vx * age;
    const y = p.y + p.vy * age + (p.gravity ?? 0) * age * age;
    if (p.shape === 'star') {
      g.translate(x, y);
      g.rotate(age * 4 + p.phase);
      const r = p.size * (1 - k * 0.4);
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 ? r * 0.42 : r;
        const a = (i / 8) * Math.PI * 2;
        if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    } else {
      g.beginPath();
      g.arc(x, y, p.size * (1 - k * 0.5), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
}
