// Golden Hour Fishing — a complete one-day fishing game.
// Cast with a charged throw, watch the bobber, hook on the bite, then work the
// tension meter to land the fish. Sell the day's catch, upgrade your gear,
// unlock new spots, and make the most of the light before dusk.
//
// Controls: mouse aims, hold + release mouse/Space casts and reels,
// 1/2/3 change spot, B shop, L log, P pause, M mute, H help, R restart day.

import { VIEW, SPECIES, SPOTS, UPGRADES, RARITY, WEATHERS, upgradeCost } from './config.js';
import {
  drawSky, drawWater, drawPier, drawFisher, drawBobber, drawFish,
  drawParticles, panel, roundRect, drawButton,
} from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

// Seeded RNG so screenshot staging and tests are reproducible.
let seed = Number(params.get('seed') ?? 20261214) >>> 0;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
const randRange = (a, b) => a + rand() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const DAY_START = 360;          // 06:00
const DAY_END = 1140;           // 19:00
const MIN_PER_SEC = 60 / 22;    // one game hour ≈ 22 real seconds

const s = {
  phase: 'title',               // title|idle|charging|casting|waiting|bite|reeling|caught|dayend
  overlay: null,                // null|shop|log|help|pause
  spotIndex: 0,
  unlocked: [true, false, false],
  coins: 40,
  levels: { rod: 0, bait: 0, line: 0 },
  clock: DAY_START + 70,
  day: 1,
  weather: WEATHERS[0],
  weatherTimer: 40,
  catchLog: [],                 // {species, kg, value, sold}
  caughtCount: 0,
  bestKg: 0,
  aimX: 860,
  power: 0,
  powerDir: 1,
  bobber: null,                 // {x, y, vx, vy, tx, state}
  biteTimer: 0,
  biteWindow: 0,
  nibbleAt: 0,
  hooked: null,                 // {species, kg, value, progress, tension, surge, surgeTimer}
  lastCatch: null,
  message: '',
  messageUntil: 0,
  rodAngle: -0.62,
  rodBend: 0,
  lean: 0,
  reelSpin: 0,
  clouds: [],
  birds: [],
  shadows: [],
  ripples: [],
  particles: [],
  buttons: [],
  mouse: { x: 0, y: 0, down: false },
  holding: false,
  time: 0,
  dayT: 0,
  sunPos: null,
  shake: 0,
  flash: 0,
};

Object.defineProperty(s, 'spot', { get() { return SPOTS[s.spotIndex]; } });

for (let i = 0; i < 7; i++) {
  s.clouds.push({ x: rand() * 1400, y: 46 + rand() * 170, scale: 0.6 + rand() * 0.9, speed: 4 + rand() * 7 });
}
for (let i = 0; i < 6; i++) {
  s.birds.push({ x: rand() * 1400, y: 70 + rand() * 150, speed: 16 + rand() * 14, phase: rand() * 9 });
}
function spawnShadow() {
  const dir = rand() < 0.5 ? 1 : -1;
  return {
    x: dir > 0 ? -80 : VIEW.w + 80,
    y: VIEW.waterY + 60 + rand() * 230,
    len: 46 + rand() * 90,
    dir,
    speed: (14 + rand() * 26) * dir,
    alpha: 0.16 + rand() * 0.22,
    wobble: 0.6 + rand(),
    phase: rand() * 9,
  };
}
for (let i = 0; i < 9; i++) {
  const f = spawnShadow();
  f.x = rand() * VIEW.w;
  s.shadows.push(f);
}

function announce(text) {
  s.message = text;
  s.messageUntil = s.time + 3.2;
  if (statusEl) statusEl.textContent = text;
}

function splash(x, y, count = 16, color = '#dff3ff') {
  for (let i = 0; i < count; i++) {
    s.particles.push({
      x, y, vx: randRange(-70, 70), vy: randRange(-190, -40),
      gravity: 520, born: s.time, life: randRange(0.4, 0.85),
      size: randRange(2, 4.6), color, shape: 'dot',
    });
  }
  s.ripples.push({ x, y: VIEW.waterY + 6, born: s.time, life: 1.4, max: 54 });
}

function sparkle(x, y, count = 22) {
  for (let i = 0; i < count; i++) {
    s.particles.push({
      x: x + randRange(-70, 70), y: y + randRange(-50, 50),
      vx: randRange(-26, 26), vy: randRange(-70, -12),
      gravity: -30, born: s.time + rand() * 0.25, life: randRange(0.7, 1.3),
      size: randRange(5, 11), color: i % 3 ? '#ffd166' : '#fff3c4',
      shape: 'star', phase: rand() * 6,
    });
  }
}

// ---- fish picking -----------------------------------------------------------

function pickSpecies(castDepth) {
  const luck = s.levels.bait * 0.09 + s.weather.luck;
  const pool = SPECIES.filter((f) => f.spots.includes(s.spotIndex));
  const weights = pool.map((f) => {
    const rarityW = [100, 46, 20, 7, 2.2][f.rarity] * (1 + luck * f.rarity * 1.6);
    const depthFit = 1 - Math.min(0.82, Math.abs(f.depth - castDepth) * 1.5);
    return rarityW * depthFit;
  });
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = rand() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[0];
}

function rollFish(castDepth) {
  const species = pickSpecies(castDepth);
  const [lo, hi] = species.weight;
  const kg = lo + Math.pow(rand(), 1.6) * (hi - lo);
  const value = Math.max(2, Math.round(kg * species.value));
  return { species, kg, value };
}

// ---- flow -------------------------------------------------------------------

function startDay() {
  s.clock = DAY_START + 40;
  s.catchLog = s.catchLog.filter((c) => !c.sold);
  s.phase = 'idle';
  s.overlay = null;
  s.bobber = null;
  s.hooked = null;
  announce(`Day ${s.day} at ${s.spot.name}. Hold to charge your cast!`);
}

function castDistance() {
  const maxX = 1160 + s.levels.rod * 14;
  return lerp(520, maxX, s.power);
}

function releaseCast() {
  const tx = castDistance();
  s.phase = 'casting';
  s.bobber = { x: 560, y: 250, tx, t: 0, dur: 0.62 + s.power * 0.3, fromX: 560, fromY: 250 };
  s.rodAngle = -0.95;
  sfx.cast();
}

function bobberLands() {
  const x = s.bobber.tx;
  s.bobber = { x, y: VIEW.waterY + 4, state: 'floating' };
  s.phase = 'waiting';
  const depth = clamp((x - 520) / 660, 0, 1);
  const base = randRange(2.4, 6.5);
  s.biteTimer = base / (s.weather.bite * (1 + s.levels.bait * 0.13));
  s.nibbleAt = s.biteTimer * randRange(0.45, 0.75);
  s.pendingFish = rollFish(depth);
  splash(x, VIEW.waterY + 4, 18);
  sfx.splash();
  announce('Bobber down. Watch it… click the instant it plunges!');
}

function startBite() {
  s.phase = 'bite';
  s.biteWindow = 0.9 + s.levels.bait * 0.07;
  splash(s.bobber.x, VIEW.waterY + 2, 12);
  sfx.bite();
  announce('BITE! Click or press Space to hook it!');
}

function hookFish() {
  const fish = s.pendingFish ?? rollFish(0.5);
  s.hooked = {
    ...fish,
    progress: 0.06,
    tension: 42,
    surge: 0,
    surgeTimer: randRange(0.7, 1.4),
    x: s.bobber.x,
    slackTimer: 0,
  };
  s.phase = 'reeling';
  s.lean = 0.7;
  splash(s.bobber.x, VIEW.waterY + 2, 26);
  sfx.hook();
  announce(`Hooked a ${fish.species.name}! Hold to reel — keep tension in the green!`);
}

function landFish() {
  const f = s.hooked;
  s.catchLog.push({ species: f.species, kg: f.kg, value: f.value, sold: false });
  s.caughtCount++;
  s.bestKg = Math.max(s.bestKg, f.kg);
  s.lastCatch = f;
  s.phase = 'caught';
  s.hooked = null;
  s.bobber = null;
  s.lean = 0;
  sparkle(700, 330, 26 + f.species.rarity * 8);
  splash(560, VIEW.waterY, 20);
  sfx.catch(f.species.rarity);
  announce(`Landed a ${f.species.name} — ${f.kg.toFixed(2)} kg, worth ${f.value} coins!`);
}

function loseFish(reason) {
  const name = s.hooked?.species.name ?? 'fish';
  s.hooked = null;
  s.bobber = null;
  s.phase = 'idle';
  s.lean = 0;
  if (reason === 'snap') { sfx.snap(); announce(`The line snapped! The ${name} is gone…`); }
  else { sfx.escape(); announce(`The ${name} slipped the hook…`); }
}

function dayValue() {
  return s.catchLog.filter((c) => !c.sold).reduce((a, c) => a + c.value, 0);
}

function sellAll() {
  const value = dayValue();
  if (value <= 0) { sfx.deny(); announce('Nothing to sell yet — go catch something!'); return; }
  for (const c of s.catchLog) c.sold = true;
  s.coins += value;
  sfx.coin();
  announce(`Sold the catch for ${value} coins.`);
}

function buyUpgrade(item) {
  if (item.id === 'coffee') {
    const cost = item.base;
    if (s.coins < cost) { sfx.deny(); announce('Not enough coins for coffee.'); return; }
    s.coins -= cost;
    s.clock = Math.max(DAY_START, s.clock - 60);
    sfx.buy();
    announce('Coffee down. One more hour of light!');
    return;
  }
  const level = s.levels[item.id];
  if (level >= item.max) { sfx.deny(); announce(`${item.name} is fully upgraded.`); return; }
  const cost = upgradeCost(item, level);
  if (s.coins < cost) { sfx.deny(); announce(`Need ${cost} coins for ${item.name}.`); return; }
  s.coins -= cost;
  s.levels[item.id]++;
  sfx.buy();
  announce(`${item.name} upgraded to level ${s.levels[item.id]}!`);
}

function chooseSpot(index) {
  if (index === s.spotIndex) return;
  if (!s.unlocked[index]) {
    const cost = SPOTS[index].unlock;
    if (s.coins < cost) {
      sfx.deny();
      announce(`${SPOTS[index].name} unlocks for ${cost} coins.`);
      return;
    }
    s.coins -= cost;
    s.unlocked[index] = true;
    sfx.buy();
    announce(`Unlocked ${SPOTS[index].name}!`);
  }
  s.spotIndex = index;
  s.bobber = null;
  s.hooked = null;
  if (s.phase !== 'title') s.phase = 'idle';
  announce(`Now fishing at ${s.spot.name}.`);
}

function endDay() {
  s.phase = 'dayend';
  s.bobber = null;
  s.hooked = null;
  sfx.dayEnd();
  announce('Dusk settles over the water. Time to tally the day.');
}

// ---- update -----------------------------------------------------------------

function update(dt) {
  s.time += dt;
  s.dayT = clamp((s.clock - DAY_START) / (DAY_END - DAY_START), 0, 1);
  s.ripples = s.ripples.filter((r) => s.time - r.born < r.life);
  s.particles = s.particles.filter((p) => s.time - p.born < p.life + 0.3);
  for (const f of s.shadows) {
    f.x += f.speed * dt;
    if ((f.dir > 0 && f.x > VIEW.w + 120) || (f.dir < 0 && f.x < -120)) Object.assign(f, spawnShadow());
  }
  if (s.overlay || s.phase === 'title' || s.phase === 'dayend') return;

  // The day clock only runs while you fish.
  s.clock += dt * MIN_PER_SEC;
  if (s.clock >= DAY_END) { endDay(); return; }
  s.weatherTimer -= dt;
  if (s.weatherTimer <= 0) {
    s.weatherTimer = randRange(38, 60);
    s.weather = s.dayT > 0.8 ? WEATHERS[3] : WEATHERS[Math.floor(rand() * 3)];
    announce(`Weather: ${s.weather.name}.`);
  }

  const targetAngle = { idle: -0.62, charging: -0.62 - s.power * 0.55, casting: -0.95,
    waiting: -0.55, bite: -0.5, reeling: -0.78, caught: -0.6 }[s.phase] ?? -0.62;
  s.rodAngle = lerp(s.rodAngle, targetAngle, Math.min(1, dt * 7));
  s.rodBend = lerp(s.rodBend, s.phase === 'reeling' ? 0.35 + s.hooked.tension / 160 : 0, Math.min(1, dt * 6));
  if (s.phase !== 'reeling') s.lean = lerp(s.lean, 0, Math.min(1, dt * 4));

  if (s.phase === 'charging') {
    s.power += s.powerDir * dt * 1.15;
    if (s.power >= 1) { s.power = 1; s.powerDir = -1; }
    if (s.power <= 0) { s.power = 0; s.powerDir = 1; }
  } else if (s.phase === 'casting' && s.bobber) {
    const b = s.bobber;
    b.t += dt / b.dur;
    const t = Math.min(1, b.t);
    b.x = lerp(b.fromX, b.tx, t);
    b.y = lerp(b.fromY, VIEW.waterY + 4, t) - Math.sin(t * Math.PI) * (120 + s.power * 90);
    if (b.t >= 1) bobberLands();
  } else if (s.phase === 'waiting') {
    s.biteTimer -= dt;
    if (s.nibbleAt > 0 && s.biteTimer <= s.nibbleAt) {
      s.nibbleAt = 0;
      s.ripples.push({ x: s.bobber.x, y: VIEW.waterY + 6, born: s.time, life: 1.1, max: 34 });
      announce('Something is nibbling…');
    }
    if (rand() < dt * 0.7) {
      s.ripples.push({ x: s.bobber.x + randRange(-26, 26), y: VIEW.waterY + 6, born: s.time, life: 1.2, max: 40 });
    }
    if (s.biteTimer <= 0) startBite();
  } else if (s.phase === 'bite') {
    s.biteWindow -= dt;
    if (rand() < dt * 9) splash(s.bobber.x, VIEW.waterY + 2, 4);
    if (s.biteWindow <= 0) {
      s.phase = 'waiting';
      s.biteTimer = randRange(2.2, 5) / s.weather.bite;
      s.nibbleAt = s.biteTimer * 0.6;
      announce('It got away with the bait. Still out there…');
    }
  } else if (s.phase === 'reeling' && s.hooked) {
    updateReeling(dt);
  }
}

function updateReeling(dt) {
  const f = s.hooked;
  const fight = f.species.fight;
  f.surgeTimer -= dt;
  if (f.surgeTimer <= 0) {
    f.surge = randRange(0.5, 1) * (0.5 + fight);
    f.surgeTimer = randRange(0.9, 1.9) - fight * 0.45;
    splash(f.x, VIEW.waterY + 2, 14);
    if (f.surge > 0.85) sfx.strain();
  }
  f.surge = Math.max(0, f.surge - dt * 1.5);
  const reelRate = 0.115 + s.levels.rod * 0.02;
  if (s.holding) {
    f.progress += reelRate * dt * (1 - f.surge * 0.5);
    f.tension += (19 + fight * 24 + f.surge * 40) * dt;
    s.reelSpin -= dt * 14;
    if (rand() < dt * 16) sfx.reelTick();
    f.slackTimer = 0;
  } else {
    f.tension -= 52 * dt;
    f.progress -= (0.008 + fight * 0.02 + f.surge * 0.026) * dt;
    f.slackTimer += dt;
  }
  f.tension = clamp(f.tension, 0, 112);
  f.progress = clamp(f.progress, -0.05, 1);
  f.x = lerp(s.bobber?.x ?? 900, 520, Math.pow(Math.max(0, f.progress), 0.8));
  if (rand() < dt * (4 + f.surge * 12)) splash(f.x, VIEW.waterY + 2, 6);
  if (f.tension >= 100) { s.shake = 0.35; loseFish('snap'); return; }
  if (f.progress <= 0 && f.slackTimer > 1.2) { loseFish('escape'); return; }
  if (f.progress >= 1) landFish();
}

// ---- input ------------------------------------------------------------------

function press() {
  if (s.overlay) return;
  if (s.phase === 'idle') {
    s.phase = 'charging';
    s.power = 0;
    s.powerDir = 1;
    s.holding = true;
  } else if (s.phase === 'bite') {
    hookFish();
    s.holding = true;
  } else if (s.phase === 'waiting') {
    // Reel in early: mostly empty, sometimes scares the fish off.
    s.bobber = null;
    s.phase = 'idle';
    sfx.splash();
    announce('Reeled in empty. Patience, angler.');
  } else if (s.phase === 'reeling') {
    s.holding = true;
  } else if (s.phase === 'caught') {
    s.phase = 'idle';
    s.lastCatch = null;
  }
}

function release() {
  if (s.phase === 'charging') {
    s.holding = false;
    releaseCast();
  } else {
    s.holding = false;
  }
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.w,
    y: (event.clientY - rect.top) / rect.height * VIEW.h,
  };
}

canvas.addEventListener('pointermove', (e) => {
  const p = canvasPos(e);
  s.mouse.x = p.x;
  s.mouse.y = p.y;
  s.aimX = p.x;
});
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  s.mouse.x = p.x;
  s.mouse.y = p.y;
  s.mouse.down = true;
  const btn = [...s.buttons].reverse().find((b) =>
    p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { btn.action(); return; }
  press();
});
window.addEventListener('pointerup', () => {
  if (s.mouse.down) release();
  s.mouse.down = false;
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  if (key === ' ' || key === 'enter') {
    e.preventDefault();
    if (s.phase === 'title') startDay();
    else if (s.phase === 'dayend') { s.day++; startDay(); }
    else press();
  } else if (key === 'b') s.overlay = s.overlay === 'shop' ? null : 'shop';
  else if (key === 'l') s.overlay = s.overlay === 'log' ? null : 'log';
  else if (key === 'h') s.overlay = s.overlay === 'help' ? null : 'help';
  else if (key === 'p' || key === 'escape') s.overlay = s.overlay ? null : 'pause';
  else if (key === 'm') { setMuted(!isMuted()); announce(isMuted() ? 'Sound off.' : 'Sound on.'); }
  else if (key === 'r' && s.phase !== 'title') { s.day++; startDay(); }
  else if (key >= '1' && key <= '3') chooseSpot(Number(key) - 1);
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') release();
});

// ---- drawing ----------------------------------------------------------------

function text(str, x, y, { size = 20, color = '#eaf4ff', align = 'left', weight = 600, shadow = true } = {}) {
  g.save();
  g.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  if (shadow) { g.shadowColor = 'rgba(8,18,34,0.65)'; g.shadowBlur = 5; g.shadowOffsetY = 2; }
  g.fillStyle = color;
  g.fillText(str, x, y);
  g.restore();
}

function addButton(x, y, w, h, label, action, opts = {}) {
  const b = { x, y, w, h, label, action, ...opts };
  s.buttons.push(b);
  const hover = s.mouse.x >= x && s.mouse.x <= x + w && s.mouse.y >= y && s.mouse.y <= y + h;
  drawButton(g, b, hover, s.time);
  return b;
}

function clockText() {
  const hh = Math.floor(s.clock / 60);
  const mm = Math.floor(s.clock % 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function drawLineAndBobber(tip) {
  const b = s.bobber;
  if (!b) {
    // Idle: line hangs from the tip with a tiny lure.
    g.strokeStyle = 'rgba(240,248,255,0.75)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(tip.tipX, tip.tipY);
    g.quadraticCurveTo(tip.tipX + 6, tip.tipY + 60, tip.tipX + 2, tip.tipY + 104);
    g.stroke();
    g.fillStyle = '#ffd166';
    g.beginPath(); g.arc(tip.tipX + 2, tip.tipY + 108, 4, 0, Math.PI * 2); g.fill();
    return;
  }
  const target = s.phase === 'reeling' && s.hooked
    ? { x: s.hooked.x, y: VIEW.waterY + 2 }
    : { x: b.x, y: b.y };
  g.strokeStyle = s.phase === 'reeling' ? 'rgba(255,240,210,0.95)' : 'rgba(240,248,255,0.8)';
  g.lineWidth = s.phase === 'reeling' ? 2.2 : 1.6;
  g.beginPath();
  g.moveTo(tip.tipX, tip.tipY);
  const sag = s.phase === 'reeling' || s.phase === 'casting' ? 6 : 46;
  g.quadraticCurveTo((tip.tipX + target.x) / 2, Math.max(tip.tipY, target.y) + sag, target.x, target.y - 8);
  g.stroke();
  if (s.phase !== 'reeling') drawBobber(g, b.x, b.y, s.time, s.phase === 'bite');
}

function drawHookedFish() {
  const f = s.hooked;
  if (!f) return;
  const len = 92 + Math.min(150, f.kg * 26);
  const leap = Math.max(0, Math.sin(s.time * 2.6)) * (10 + f.surge * 34);
  const y = VIEW.waterY + 16 - leap;
  const flop = Math.sin(s.time * 10) * 0.16 * (0.5 + f.surge);
  drawFish(g, f.x, y, len, f.species, -1, flop, s.time);
  if (f.surge > 0.55) {
    text('!', f.x, y - len * 0.42, { size: 40, color: '#ffd166', align: 'center', weight: 900 });
  }
}

function drawAimGuide() {
  if (s.phase !== 'idle' && s.phase !== 'charging') return;
  const tx = s.phase === 'charging' ? castDistance() : clamp(s.aimX, 520, 1160);
  g.save();
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.setLineDash([4, 9]);
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(560, 250);
  g.quadraticCurveTo((560 + tx) / 2, 250 - 190, tx, VIEW.waterY + 4);
  g.stroke();
  g.setLineDash([]);
  g.strokeStyle = 'rgba(255,209,102,0.9)';
  g.beginPath();
  g.ellipse(tx, VIEW.waterY + 6, 26 + Math.sin(s.time * 4) * 3, 8, 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();
  const depth = clamp((tx - 520) / 660, 0, 1);
  const label = depth < 0.33 ? 'Shallows · small & quick' : depth < 0.7 ? 'Mid-water · a mixed bag' : 'Deep water · big & stubborn';
  text(label, tx, VIEW.waterY + 34, { size: 17, align: 'center', color: '#ffe9b0' });
}

function drawHUD() {
  panel(g, 18, 14, 1244, 62, 0.72);
  text(`Day ${s.day}`, 42, 45, { size: 23, weight: 800 });
  text(`${clockText()} · ${s.weather.name}`, 150, 45, { size: 19, color: '#cfe6ff' });
  // Day progress sun bar.
  roundRect(g, 150, 62, 210, 6, 3);
  g.fillStyle = 'rgba(255,255,255,0.22)'; g.fill();
  roundRect(g, 150, 62, 210 * s.dayT, 6, 3);
  g.fillStyle = '#ffd166'; g.fill();
  text(`🪙 ${s.coins}`, 420, 45, { size: 23, weight: 800, color: '#ffd166' });
  text(`🎣 Caught ${s.caughtCount}`, 560, 45, { size: 21, weight: 700 });
  text(`🧺 Day's catch ${dayValue()} coins`, 760, 45, { size: 21, weight: 700, color: '#a8e6c3' });
  addButton(1052, 24, 92, 42, 'Shop', () => { s.overlay = s.overlay === 'shop' ? null : 'shop'; sfx.click(); }, { font: 19 });
  addButton(1154, 24, 92, 42, 'Log', () => { s.overlay = s.overlay === 'log' ? null : 'log'; sfx.click(); }, { font: 19 });
  // Spot tabs.
  SPOTS.forEach((spot, i) => {
    const x = 18 + i * 196;
    const active = i === s.spotIndex;
    const label = s.unlocked[i] ? `${i + 1} ${spot.name}` : `🔒 ${spot.name} ${spot.unlock}🪙`;
    addButton(x, 88, 186, 40, label, () => chooseSpot(i), { font: 17, primary: active });
  });
  addButton(1162, 88, 100, 40, isMuted() ? '🔇 M' : '🔊 M', () => setMuted(!isMuted()), { font: 17 });
}

function drawHint() {
  const hints = {
    idle: 'Hold mouse or Space to charge — release to cast. Aim farther for bigger fish.',
    charging: 'Release to cast!',
    casting: '…',
    waiting: 'Wait for the bobber to plunge, then click fast!',
    bite: 'NOW! Click or press Space!',
    reeling: 'Hold to reel. Ease off when the fish surges — red tension snaps the line!',
    caught: 'Click to keep fishing.',
  };
  const hint = hints[s.phase];
  if (hint) text(hint, VIEW.w / 2, VIEW.h - 26, { size: 20, align: 'center', color: '#eaf4ff' });
  if (s.message && s.time < s.messageUntil) {
    panel(g, VIEW.w / 2 - 430, 140, 860, 52, 0.78);
    text(s.message, VIEW.w / 2, 167, { size: 21, align: 'center', weight: 700, color: '#ffe9b0' });
  }
}

function drawPowerMeter() {
  if (s.phase !== 'charging') return;
  const x = 440, y = 690, w = 400, h = 26;
  panel(g, x - 16, y - 44, w + 32, 92, 0.8);
  text('CAST POWER', x + w / 2, y - 22, { size: 17, align: 'center', weight: 800, color: '#ffe9b0' });
  roundRect(g, x, y, w, h, 12);
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fill();
  const grad = g.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fe0a8'); grad.addColorStop(0.65, '#ffd166'); grad.addColorStop(1, '#e4572e');
  roundRect(g, x, y, w * s.power, h, 12);
  g.fillStyle = grad; g.fill();
}

function drawTensionMeter() {
  if (s.phase !== 'reeling' || !s.hooked) return;
  const f = s.hooked;
  const x = 340, y = 668, w = 600, h = 30;
  const safeLo = 30 - s.levels.line * 3;
  const safeHi = 74 + s.levels.line * 4;
  panel(g, x - 20, y - 58, w + 40, 128, 0.85);
  text(`Reeling: ${f.species.name} · ${f.kg.toFixed(2)} kg`, x + w / 2, y - 36,
    { size: 20, align: 'center', weight: 800, color: '#ffe9b0' });
  // Progress to shore.
  roundRect(g, x, y - 18, w, 10, 5);
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fill();
  roundRect(g, x, y - 18, w * clamp(f.progress, 0, 1), 10, 5);
  g.fillStyle = '#6fc3ff'; g.fill();
  text('🏁', x + w + 4, y - 13, { size: 16 });
  // Tension track with safe zone.
  roundRect(g, x, y + 6, w, h, 13);
  g.fillStyle = 'rgba(255,255,255,0.16)'; g.fill();
  roundRect(g, x + w * safeLo / 100, y + 6, w * (safeHi - safeLo) / 100, h, 10);
  g.fillStyle = 'rgba(90,220,140,0.55)'; g.fill();
  roundRect(g, x + w * 0.9, y + 6, w * 0.1, h, 10);
  g.fillStyle = 'rgba(228,60,40,0.65)'; g.fill();
  const tx = x + w * clamp(f.tension, 0, 100) / 100;
  g.fillStyle = f.tension > safeHi ? '#ff5a3c' : '#ffffff';
  roundRect(g, tx - 5, y + 1, 10, h + 10, 5); g.fill();
  text('LINE TENSION', x, y + 56, { size: 15, weight: 800, color: '#cfe6ff' });
  text(f.surge > 0.55 ? '⚠ It surges — ease off!' : s.holding ? 'Reeling…' : 'Hold to reel',
    x + w, y + 56, { size: 17, align: 'right', weight: 800, color: f.surge > 0.55 ? '#ffb36b' : '#eaf4ff' });
}

function drawCatchCard() {
  if (s.phase !== 'caught' || !s.lastCatch) return;
  const f = s.lastCatch;
  const r = RARITY[f.species.rarity];
  const w = 560, h = 330, x = (VIEW.w - w) / 2, y = 190;
  panel(g, x, y, w, h, 0.94);
  text('✨ CAUGHT! ✨', VIEW.w / 2, y + 44, { size: 34, align: 'center', weight: 900, color: '#ffd166' });
  drawFish(g, VIEW.w / 2, y + 138, 250, f.species, 1, Math.sin(s.time * 6) * 0.08, s.time);
  text(f.species.name, VIEW.w / 2, y + 218, { size: 32, align: 'center', weight: 900 });
  text(`${'★'.repeat(r.stars)}${'☆'.repeat(5 - r.stars)} ${r.name}`,
    VIEW.w / 2, y + 252, { size: 21, align: 'center', weight: 800, color: r.color });
  text(`${f.kg.toFixed(2)} kg · worth ${f.value} coins · catch #${s.caughtCount} today`,
    VIEW.w / 2, y + 286, { size: 20, align: 'center', color: '#cfe6ff' });
}

function drawShop() {
  const w = 860, h = 560, x = (VIEW.w - w) / 2, y = 128;
  panel(g, x, y, w, h, 0.96);
  text('🛒 Tackle Shop', x + 44, y + 52, { size: 34, weight: 900, color: '#ffd166' });
  text(`🪙 ${s.coins} coins · Day's catch worth ${dayValue()}`,
    x + w - 44, y + 52, { size: 21, align: 'right', weight: 800, color: '#a8e6c3' });
  UPGRADES.forEach((item, i) => {
    const rowY = y + 104 + i * 92;
    roundRect(g, x + 36, rowY, w - 72, 80, 14);
    g.fillStyle = 'rgba(255,255,255,0.07)'; g.fill();
    const level = item.id === 'coffee' ? 0 : s.levels[item.id];
    const pips = item.id === 'coffee' ? '☕' : '●'.repeat(level) + '○'.repeat(item.max - level);
    text(item.name, x + 64, rowY + 26, { size: 24, weight: 800 });
    text(`${item.blurb}  ${pips}`, x + 64, rowY + 56, { size: 18, color: '#cfe6ff' });
    const maxed = item.id !== 'coffee' && level >= item.max;
    const cost = item.id === 'coffee' ? item.base : upgradeCost(item, level);
    addButton(x + w - 236, rowY + 16, 172, 48,
      maxed ? 'MAX' : `Buy · ${cost}🪙`, () => buyUpgrade(item),
      { font: 20, primary: !maxed && s.coins >= cost, disabled: maxed || s.coins < cost });
    if (!maxed) text(item.effect(level + 1), x + w - 150, rowY + 72, { size: 14, align: 'center', color: '#8fb8d9' });
  });
  addButton(x + 44, y + h - 72, 300, 50, `Sell catch · +${dayValue()}🪙`, sellAll,
    { font: 20, primary: dayValue() > 0, disabled: dayValue() <= 0 });
  addButton(x + w - 224, y + h - 72, 180, 50, 'Close (B)', () => { s.overlay = null; }, { font: 20 });
}

function drawLog() {
  const w = 860, h = 560, x = (VIEW.w - w) / 2, y = 128;
  panel(g, x, y, w, h, 0.96);
  text('📖 Catch Log', x + 44, y + 52, { size: 34, weight: 900, color: '#ffd166' });
  text(`Caught ${s.caughtCount} · Best ${s.bestKg.toFixed(2)} kg · Day's catch ${dayValue()} coins`,
    x + w - 44, y + 52, { size: 20, align: 'right', weight: 700, color: '#a8e6c3' });
  const rows = [...s.catchLog].reverse().slice(0, 9);
  if (rows.length === 0) {
    text('No fish yet. The water is waiting…', VIEW.w / 2, y + 240, { size: 24, align: 'center', color: '#cfe6ff' });
  }
  rows.forEach((c, i) => {
    const rowY = y + 100 + i * 44;
    if (i % 2 === 0) {
      roundRect(g, x + 36, rowY - 19, w - 72, 40, 10);
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.fill();
    }
    drawFish(g, x + 104, rowY + 1, 74, c.species, 1, 0, s.time + i);
    text(c.species.name, x + 168, rowY + 1, { size: 21, weight: 700 });
    text(`${'★'.repeat(RARITY[c.species.rarity].stars)}`, x + 470, rowY + 1,
      { size: 18, color: RARITY[c.species.rarity].color });
    text(`${c.kg.toFixed(2)} kg`, x + 580, rowY + 1, { size: 20, color: '#cfe6ff' });
    text(c.sold ? `${c.value}🪙 sold` : `${c.value}🪙`, x + w - 64, rowY + 1,
      { size: 20, align: 'right', weight: 800, color: c.sold ? '#8fb8d9' : '#ffd166' });
  });
  addButton(x + 44, y + h - 72, 300, 50, `Sell all · +${dayValue()}🪙`, sellAll,
    { font: 20, primary: dayValue() > 0, disabled: dayValue() <= 0 });
  addButton(x + w - 224, y + h - 72, 180, 50, 'Close (L)', () => { s.overlay = null; }, { font: 20 });
}

function drawHelp() {
  const w = 780, h = 540, x = (VIEW.w - w) / 2, y = 138;
  panel(g, x, y, w, h, 0.96);
  text('How to fish', VIEW.w / 2, y + 52, { size: 34, align: 'center', weight: 900, color: '#ffd166' });
  const lines = [
    '🎯  Aim with the mouse. Farther casts reach bigger, rarer fish.',
    '🖱️  Hold mouse / Space to charge the cast, release to throw.',
    '👀  Watch the bobber. Click the instant it plunges to hook.',
    '🎣  Hold to reel. Keep line tension in the green zone;',
    '      ease off when the fish surges or the line will snap.',
    '🧺  Sell the day\'s catch in the Shop or Log for coins.',
    '⬆️  Upgrade rod, bait and line. Unlock Misty Lake & Coral Cove.',
    '🌦️  Weather and golden hour change the odds. Fish before dusk!',
    '',
    'Keys: 1/2/3 spots · B shop · L log · P pause · M mute · R new day',
  ];
  lines.forEach((line, i) => text(line, x + 64, y + 116 + i * 40, { size: 21 }));
  addButton(VIEW.w / 2 - 110, y + h - 76, 220, 52, 'Got it!', () => { s.overlay = null; }, { primary: true, font: 21 });
}

function drawTitle() {
  g.save();
  const grad = g.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, 'rgba(10,24,48,0.42)');
  grad.addColorStop(0.55, 'rgba(10,24,48,0.05)');
  grad.addColorStop(1, 'rgba(10,24,48,0.35)');
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  g.restore();
  text('🎣', VIEW.w / 2, 118, { size: 54, align: 'center' });
  g.save();
  g.font = '900 92px "Segoe UI", system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(120,50,0,0.55)';
  g.shadowBlur = 0;
  g.shadowOffsetY = 6;
  const titleGrad = g.createLinearGradient(0, 150, 0, 240);
  titleGrad.addColorStop(0, '#fff3c4');
  titleGrad.addColorStop(0.55, '#ffd166');
  titleGrad.addColorStop(1, '#f08c1e');
  g.fillStyle = titleGrad;
  g.fillText('Golden Hour Fishing', VIEW.w / 2, 196);
  g.restore();
  text('One pier, one rod, one perfect day. Catch, sell, upgrade — before dusk.',
    VIEW.w / 2, 262, { size: 24, align: 'center', color: '#eaf4ff', weight: 700 });
  addButton(VIEW.w / 2 - 170, 312, 340, 72, '▶  Start fishing', () => { sfx.click(); startDay(); },
    { primary: true, font: 30 });
  addButton(VIEW.w / 2 - 170, 402, 340, 56, 'How to play (H)', () => { s.overlay = 'help'; }, { font: 22 });
  text('Mouse + keyboard · sound on for splashes · M to mute',
    VIEW.w / 2, 500, { size: 18, align: 'center', color: '#cfe6ff' });
}

function drawDayEnd() {
  panel(g, VIEW.w / 2 - 400, 150, 800, 470, 0.96);
  text('🌇 Day\'s end', VIEW.w / 2, 216, { size: 44, align: 'center', weight: 900, color: '#ffd166' });
  const unsold = dayValue();
  const lines = [
    `Fish caught today: ${s.caughtCount}`,
    `Heaviest catch: ${s.bestKg.toFixed(2)} kg`,
    `Catch still in the basket: ${unsold} coins`,
    `Coins in pocket: ${s.coins}`,
  ];
  lines.forEach((line, i) => text(line, VIEW.w / 2, 292 + i * 46, { size: 25, align: 'center' }));
  if (unsold > 0) {
    addButton(VIEW.w / 2 - 330, 492, 310, 58, `Sell catch · +${unsold}🪙`, sellAll, { primary: true, font: 22 });
  }
  addButton(VIEW.w / 2 + (unsold > 0 ? 20 : -155), 492, 310, 58, '☀ Next day', () => { s.day++; startDay(); },
    { primary: unsold <= 0, font: 22 });
}

function draw() {
  s.buttons = [];
  g.save();
  if (s.shake > 0) {
    g.translate(randRange(-6, 6) * s.shake * 3, randRange(-4, 4) * s.shake * 3);
    s.shake = Math.max(0, s.shake - 0.016);
  }
  drawSky(g, s, s.time);
  drawWater(g, s, s.time);
  drawAimGuide();
  drawPier(g, s, s.time);
  const tip = drawFisher(g, s, s.time);
  drawLineAndBobber(tip);
  drawHookedFish();
  drawParticles(g, s.particles, s.time);
  g.restore();

  if (s.phase === 'title') drawTitle();
  else {
    drawHUD();
    drawPowerMeter();
    drawTensionMeter();
    drawCatchCard();
    drawHint();
    if (s.phase === 'dayend') drawDayEnd();
  }
  if (s.overlay === 'shop') drawShop();
  else if (s.overlay === 'log') drawLog();
  else if (s.overlay === 'help') drawHelp();
  else if (s.overlay === 'pause') {
    panel(g, VIEW.w / 2 - 260, 270, 520, 240, 0.95);
    text('⏸ Paused', VIEW.w / 2, 340, { size: 40, align: 'center', weight: 900, color: '#ffd166' });
    addButton(VIEW.w / 2 - 140, 396, 280, 58, 'Resume (P)', () => { s.overlay = null; }, { primary: true, font: 22 });
  }
}

// ---- screenshot staging -------------------------------------------------------
// ?shot=cover|title|catch|shop renders a real, staged moment of the game so the
// entry screenshots show distinct states. Everything drawn is the game's own code.

function stageShot(kind) {
  s.clock = DAY_START + 96;
  s.coins = 186;
  s.levels = { rod: 1, bait: 1, line: 1 };
  const demo = [
    ['perch', 0.62], ['carp', 1.84], ['bass', 2.35], ['minnow', 0.18], ['koi', 1.12],
  ];
  s.catchLog = demo.map(([id, kg]) => {
    const species = SPECIES.find((f) => f.id === id);
    return { species, kg, value: Math.round(kg * species.value), sold: false };
  });
  s.caughtCount = s.catchLog.length;
  s.bestKg = 2.35;
  if (kind === 'title') {
    s.phase = 'title';
    s.bobber = { x: 880, y: VIEW.waterY + 4, state: 'floating' };
  } else if (kind === 'cover') {
    s.phase = 'reeling';
    const species = SPECIES.find((f) => f.id === 'bass');
    s.bobber = { x: 905, y: VIEW.waterY + 4, state: 'floating' };
    s.hooked = { species, kg: 3.42, value: 137, progress: 0.42, tension: 63, surge: 0.85, surgeTimer: 9, x: 905, slackTimer: 0 };
    s.lean = 0.8;
    s.holding = true;
    announce('Hooked a Harbour Bass! Hold to reel — keep tension in the green!');
    splash(905, VIEW.waterY + 2, 22);
  } else if (kind === 'catch') {
    s.phase = 'caught';
    const species = SPECIES.find((f) => f.id === 'koi');
    s.lastCatch = { species, kg: 1.86, value: 158 };
    s.catchLog.push({ species, kg: 1.86, value: 158, sold: false });
    s.caughtCount = 6;
    s.bestKg = 2.35;
    sparkle(640, 320, 34);
  } else if (kind === 'shop') {
    s.phase = 'idle';
    s.overlay = 'shop';
    s.bobber = { x: 840, y: VIEW.waterY + 4, state: 'floating' };
  } else if (kind === 'log') {
    s.phase = 'idle';
    s.overlay = 'log';
  }
}

if (SHOT) stageShot(SHOT);

// Test hooks: let automated checks drive the real game state.
window.__fishing = {
  state: s,
  startDay, press, release, hookFish, landFish, sellAll, buyUpgrade, chooseSpot,
  setHolding: (v) => { s.holding = v; },
};

// ---- main loop ----------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  else { s.time += dt; s.dayT = clamp((s.clock - DAY_START) / (DAY_END - DAY_START), 0, 1); }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
