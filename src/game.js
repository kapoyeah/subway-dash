import { Renderer } from './renderer.js';
import { mat4Compose, mat4Multiply, clamp } from './math.js';

export const LANE_X = [-2.4, 0, 2.4];
const GROUND_Y = 0.07;
const COIN_Y = 1.15;
const BASE_SPEED = 15.5;
const MAX_SPEED = 31;
const JUMP_V = 9.4;
const SUPER_JUMP_MULT = 1.65;
const SUPER_GRAVITY = 0.75;
const GRAVITY = 25;
const BARRIER_CLEAR = 1.0;
const CAR_CLEAR = 1.02;
const BUS_CLEAR = 3.15;
const GATE_CLEAR = 2.7;
const ROLL_TIME = 0.68;
const SPAWN_AHEAD = 138;
const WORLD_LEN = 320;
const DASH_GAP = 5.0;
const DASH_LEN = 2.2;
const CROSS_GAP = 96;
const BEST_KEY = 'subway-dash-best';
const WALLET_KEY = 'subway-dash-coins';
const OWNED_KEY = 'subway-dash-owned';
const CHARACTER_KEY = 'subway-dash-character';
const FIXED = 1 / 60;
const TAU = Math.PI * 2;

export const POWER_DURATION = { jump: 8, magnet: 7, shield: 6 };
const POWER_TYPES = ['jump', 'magnet', 'shield'];
const POWER_NAMES = { jump: 'Super Jump', magnet: 'Coin Magnet', shield: 'Shield' };

const col = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

const COL = {
  ground: col(0x8fa3b2), road: col(0x3d4451), laneLine: col(0xf2efe2), edgeLine: col(0xffc83d),
  crosswalk: col(0xe9e6da), sidewalk: col(0xcfc7b9), curb: col(0xb7ae9f), curbOuter: col(0xa59a8e),
  pole: col(0x2f4156), lamp: col(0xfff0b8), gantry: col(0x35536a), gantryAccent: col(0xffbd2e),
  signGreen: col(0x1f8a5b),
  barrierDark: col(0x354253), barrierRed: col(0xe8452f), barrierWhite: col(0xf7f0df), amber: col(0xffc42e),
  gateBar: col(0xffc42e), gateDark: col(0x202a3a), gateSign: col(0x1b66d6), gateStripe: col(0x1d2a3c),
  white: col(0xfbfbf7), red: col(0xff3b30),
  gold: col(0xffc323), goldLight: col(0xffe16b), goldDark: col(0xe89b0c),
  warmWin: col(0xffe4a3), glassA: col(0x6aa9d6), glassB: col(0x3d6d92), storeGlass: col(0x294d69),
  tyre: col(0x1b1f27), hub: col(0xcfd6de), busDark: col(0x242a33), busRoof: col(0xe9eef3),
  busWindow: col(0x1b3149), busWindowLit: col(0xffe2a0), headlight: col(0xfff3b0), carGlass: col(0x22364d),
};

const POWER_COLORS = { jump: col(0x7c5cff), magnet: col(0xff4f8b), shield: col(0x17b8a6) };

const BUS_SKINS = [
  { body: col(0xf0b429), accent: col(0xfff1cf) },
  { body: col(0x2a9d8f), accent: col(0xffe8a3) },
  { body: col(0xe76f51), accent: col(0xfff0dc) },
  { body: col(0x3a86ff), accent: col(0xffd166) },
  { body: col(0x9b5de5), accent: col(0xffe066) },
  { body: col(0xef476f), accent: col(0xfefae0) },
];

const CAR_SKINS = [
  { body: col(0xe63946), accent: col(0xf1faee) },
  { body: col(0x457b9d), accent: col(0xf1faee) },
  { body: col(0xf4a261), accent: col(0x264653) },
  { body: col(0x2a9d8f), accent: col(0xe9c46a) },
  { body: col(0xe9c46a), accent: col(0x264653) },
  { body: col(0x8ecae6), accent: col(0x023047) },
  { body: col(0xf1faee), accent: col(0xe63946) },
];

const BUILDING_SKINS = [
  { body: col(0xe98a6c), trim: col(0xfff1dd), accent: col(0x1c8f8a) },
  { body: col(0xf0c36b), trim: col(0xfff6dc), accent: col(0xd9543f) },
  { body: col(0x6d9dc5), trim: col(0xf2f7fb), accent: col(0xffc84a) },
  { body: col(0x71b5a2), trim: col(0xf3fbf7), accent: col(0xe96a4b) },
  { body: col(0xa28fc7), trim: col(0xf7f2ff), accent: col(0xffb347) },
  { body: col(0xd9775f), trim: col(0xfff2e0), accent: col(0x277da1) },
  { body: col(0xe7b38a), trim: col(0xfff7eb), accent: col(0x5b8e7d) },
];

// Runners for the shop. Colors are hex numbers (0xRRGGBB).
export const CHARACTERS = [
  {
    id: 'dash', name: 'Dash', price: 0,
    colors: { hoodie: 0xff6f2c, hoodieDark: 0xd94f16, pants: 0x253654, shoe: 0xf4f2ec, sole: 0xe23d2e,
      cap: 0x1f7ae0, hair: 0x3a2418, pack: 0x0e9aa7, packLight: 0x27bcc4, packDark: 0x08727c, skin: 0xd9a077 },
  },
  {
    id: 'mint', name: 'Mint', price: 50,
    colors: { hoodie: 0x2fbf8f, hoodieDark: 0x1b8f6a, pants: 0x2b3350, shoe: 0xffffff, sole: 0x1b8f6a,
      cap: 0xf4f6f8, hair: 0x2a1c12, pack: 0xffc94a, packLight: 0xffe08a, packDark: 0xd99a1c, skin: 0xe2b08a },
  },
  {
    id: 'violet', name: 'Violet', price: 120,
    colors: { hoodie: 0x8a5cf6, hoodieDark: 0x6a3fd6, pants: 0x1e2438, shoe: 0xff7bd5, sole: 0x4a2a8a,
      cap: 0xffd23f, hair: 0x241a2e, pack: 0xff5d8f, packLight: 0xff8fb2, packDark: 0xc93a6b, skin: 0xc98f66 },
  },
  {
    id: 'blaze', name: 'Blaze', price: 250,
    colors: { hoodie: 0xe63946, hoodieDark: 0xb3242f, pants: 0x1b1d24, shoe: 0x2b2d33, sole: 0xffc32e,
      cap: 0x111318, hair: 0x1c1410, pack: 0x2b2d33, packLight: 0xffc32e, packDark: 0x111318, skin: 0x8f5f3e },
  },
  {
    id: 'robo', name: 'Robo', price: 450,
    colors: { hoodie: 0xb9c7d8, hoodieDark: 0x8a9bb0, pants: 0x3b4a5e, shoe: 0x22d3ee, sole: 0x0e7490,
      cap: 0x22d3ee, hair: 0x51617a, pack: 0x3b4a5e, packLight: 0x67e8f9, packDark: 0x24303f, skin: 0xd7e1ec },
  },
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function wrapZ(z) {
  return ((((z + WORLD_LEN / 2) % WORLD_LEN) + WORLD_LEN) % WORLD_LEN) - WORLD_LEN / 2;
}

export class Game {
  constructor(canvas, audio) {
    this.canvas = canvas;
    this.audio = audio;
    this.renderer = new Renderer(canvas);
    this.state = 'menu';
    this.time = 0;
    this.acc = 0;
    this.best = this.loadBest();
    this.wallet = 0;
    this.owned = ['dash'];
    this.selected = 'dash';
    this.pal = null;
    this.loadSave();
    this.onStateChange = null;
    this.onHud = null;
    this.onCoin = null;
    this.onCrash = null;
    this._lastHud = { score: -1, coins: -1, best: -1, wallet: -1, powerKey: '' };
    this._m = new Float32Array(16);
    this._tA = new Float32Array(16);
    this._tB = new Float32Array(16);
    this._root = new Float32Array(16);
    this.city = this.buildCity();
    this.resetWorld();
    this.resize();
    this._last = performance.now();
    this._tick = this._tick.bind(this);
  }

  // ---------- Saved data ----------

  loadBest() {
    try { return Math.max(0, Math.floor(Number(localStorage.getItem(BEST_KEY)) || 0)); }
    catch { return 0; }
  }

  saveBest() {
    try { localStorage.setItem(BEST_KEY, String(this.best)); } catch { /* ignore */ }
  }

  loadSave() {
    try {
      this.wallet = Math.max(0, Math.floor(Number(localStorage.getItem(WALLET_KEY)) || 0));
      const owned = JSON.parse(localStorage.getItem(OWNED_KEY) || '[]');
      const list = ['dash'];
      if (Array.isArray(owned)) {
        for (const id of owned) {
          if (id !== 'dash' && CHARACTERS.some((c) => c.id === id) && !list.includes(id)) list.push(id);
        }
      }
      this.owned = list;
      const sel = localStorage.getItem(CHARACTER_KEY);
      this.selected = list.includes(sel) ? sel : 'dash';
    } catch { /* keep defaults */ }
  }

  saveWallet() {
    try { localStorage.setItem(WALLET_KEY, String(this.wallet)); } catch { /* ignore */ }
  }

  saveCharacters() {
    try {
      localStorage.setItem(OWNED_KEY, JSON.stringify(this.owned));
      localStorage.setItem(CHARACTER_KEY, this.selected);
    } catch { /* ignore */ }
  }

  setPalette() {
    const def = CHARACTERS.find((c) => c.id === this.selected) || CHARACTERS[0];
    const pal = {};
    for (const k of Object.keys(def.colors)) pal[k] = col(def.colors[k]);
    this.pal = pal;
  }

  selectCharacter(id) {
    if (!this.owned.includes(id) || this.selected === id) return false;
    this.selected = id;
    this.setPalette();
    this.saveCharacters();
    return true;
  }

  buyCharacter(id) {
    const def = CHARACTERS.find((c) => c.id === id);
    if (!def || this.owned.includes(id) || this.wallet < def.price) return false;
    this.wallet -= def.price;
    this.owned.push(id);
    this.selected = id;
    this.setPalette();
    this.saveWallet();
    this.saveCharacters();
    this.emitHud(true);
    return true;
  }

  // ---------- Loop and state ----------

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth || window.innerWidth || 1280;
    const h = this.canvas.clientHeight || window.innerHeight || 720;
    this.renderer.resize(w, h, dpr);
  }

  startLoop() {
    requestAnimationFrame(this._tick);
  }

  _tick(now) {
    const dt = Math.min(0.1, Math.max(0, (now - this._last) / 1000));
    this._last = now;
    this.update(dt);
    this.render(now / 1000);
    requestAnimationFrame(this._tick);
  }

  update(dt) {
    this.time += dt;
    if (this.state === 'playing') {
      this.acc += dt;
      let guard = 0;
      while (this.acc >= FIXED && guard < 5) {
        this.step(FIXED);
        this.acc -= FIXED;
        guard++;
        if (this.state !== 'playing') { this.acc = 0; break; }
      }
      if (guard >= 5) this.acc = 0;
    } else if (this.state === 'menu') {
      this.menuTime += dt;
      const p = this.player;
      p.runPhase += dt * 9.5;
      p.x += (LANE_X[p.lane] - p.x) * (1 - Math.exp(-dt * 10));
      this.camX += (p.x * 0.18 - this.camX) * (1 - Math.exp(-dt * 6));
    } else if (this.state === 'over') {
      this.deadTime += dt;
      this.updateParticles(dt, 0);
      this.shake = Math.max(0, this.shake - dt * 1.8);
    }
  }

  setState(state) {
    this.state = state;
    if (this.onStateChange) this.onStateChange(state);
  }

  start() {
    if (this.state === 'playing') return;
    this.resetWorld();
    this.emitHud(true);
    this.setState('playing');
  }

  pause() {
    if (this.state !== 'playing') return;
    this.acc = 0;
    this.saveWallet();
    this.setState('paused');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.acc = 0;
    this.setState('playing');
  }

  resetWorld() {
    this.distance = 0;
    this.score = 0;
    this.coinCount = 0;
    this.speed = BASE_SPEED;
    this.acc = 0;
    this.shake = 0;
    this.deadTime = 0;
    this.menuTime = 0;
    this.camX = 0;
    this.newBest = false;
    this.powerCount = 0;
    this.setPalette();
    this.player = {
      lane: 1, x: 0, jumpY: 0, vy: 0, grounded: true,
      rollTimer: 0, rollQueued: false, runPhase: 0, lastStride: 0,
      powers: { jump: 0, magnet: 0, shield: 0 },
    };
    this.entities = [];
    this.particles = [];
    this.eventCount = 0;
    this.nextSpawnZ = -48;
    while (this.nextSpawnZ > -SPAWN_AHEAD) this.spawnEvent();
  }

  emitHud(force = false) {
    const p = this.player;
    const powers = [];
    let powerKey = '';
    if (p) {
      for (const type of POWER_TYPES) {
        const remain = p.powers[type];
        if (remain > 0) {
          powers.push({ type, name: POWER_NAMES[type], remain, total: POWER_DURATION[type] });
          powerKey += `${type}:${Math.ceil(remain * 20)}|`;
        }
      }
    }
    const hud = { score: this.score, coins: this.coinCount, best: this.best, wallet: this.wallet, powers };
    const last = this._lastHud;
    if (!force && hud.score === last.score && hud.coins === last.coins && hud.best === last.best
      && hud.wallet === last.wallet && powerKey === last.powerKey) return;
    this._lastHud = { score: hud.score, coins: hud.coins, best: hud.best, wallet: hud.wallet, powerKey };
    if (this.onHud) this.onHud(hud);
  }

  // ---------- Input actions ----------

  moveLane(dir) {
    if (this.state !== 'playing') return;
    const p = this.player;
    const next = clamp(p.lane + dir, 0, 2);
    if (next === p.lane) return;
    p.lane = next;
    this.audio.move();
  }

  jump() {
    if (this.state !== 'playing') return;
    const p = this.player;
    if (p.jumpY > 0.001 || !p.grounded) return;
    const mult = p.powers.jump > 0 ? SUPER_JUMP_MULT : 1;
    p.vy = JUMP_V * mult;
    p.jumpY = 0.001;
    p.grounded = false;
    p.rollTimer = 0;
    p.rollQueued = false;
    this.audio.jump();
    this.spawnDust(p.x, 0, 4, 0.22, COL.sidewalk);
  }

  roll() {
    if (this.state !== 'playing') return;
    const p = this.player;
    this.audio.roll();
    if (!p.grounded || p.jumpY > 0.02) {
      // Fast fall, then roll on landing.
      p.vy = Math.min(p.vy, -18);
      p.rollTimer = 0;
      p.rollQueued = true;
    } else {
      p.rollTimer = ROLL_TIME;
      p.rollQueued = false;
      this.spawnDust(p.x, 0.1, 3, 0.18, COL.sidewalk);
    }
  }

  step(dt) {
    const p = this.player;
    this.speed = Math.min(MAX_SPEED, BASE_SPEED + (this.distance / 1200) * (MAX_SPEED - BASE_SPEED));
    const dz = this.speed * dt;
    this.distance += dz;
    this.nextSpawnZ += dz;

    // Power-up timers.
    for (const type of POWER_TYPES) {
      if (p.powers[type] > 0) p.powers[type] = Math.max(0, p.powers[type] - dt);
    }

    // Jump arc. Super Jump floats a little, so a jump lasts long enough to clear a bus.
    if (!p.grounded) {
      const grav = GRAVITY * (p.powers.jump > 0 ? SUPER_GRAVITY : 1);
      p.vy -= grav * dt;
      p.jumpY += p.vy * dt;
      if (p.jumpY <= 0) {
        p.jumpY = 0;
        p.vy = 0;
        p.grounded = true;
        if (p.rollQueued) {
          p.rollQueued = false;
          p.rollTimer = ROLL_TIME;
        } else {
          this.spawnDust(p.x, 0.05, 3, 0.16, COL.sidewalk);
        }
      }
    }
    if (p.rollTimer > 0) p.rollTimer = Math.max(0, p.rollTimer - dt);

    // Smooth lane slide.
    const targetX = LANE_X[p.lane];
    p.x += (targetX - p.x) * (1 - Math.exp(-dt * 17));
    if (Math.abs(targetX - p.x) < 0.002) p.x = targetX;
    this.camX += (p.x * 0.18 - this.camX) * (1 - Math.exp(-dt * 7));

    // Run cycle. One small dust puff per step sells the running motion.
    if (p.grounded) {
      p.runPhase += dt * (8.2 + this.speed * 0.28);
      const stride = Math.floor(p.runPhase / Math.PI);
      if (stride !== p.lastStride) {
        p.lastStride = stride;
        this.spawnDust(p.x + (stride % 2 === 0 ? 0.19 : -0.19), 0.35, 2, 0.12, COL.crosswalk);
      }
    } else {
      p.runPhase += dt * 5;
    }

    for (const e of this.entities) e.z += dz;
    this.updateParticles(dt, dz);
    this.entities = this.entities.filter((e) => e.z < 18 && !e.taken);

    while (this.nextSpawnZ > -SPAWN_AHEAD) this.spawnEvent();

    // Coin magnet pulls nearby coins toward the runner.
    if (p.powers.magnet > 0) {
      const k = 1 - Math.exp(-dt * 8);
      for (const c of this.entities) {
        if (c.kind !== 'coin' || c.taken) continue;
        if (c.z > 1.2 || c.z < -13) continue;
        if (Math.abs(c.x - p.x) > 4.2) continue;
        c.x += (p.x - c.x) * k;
        c.z += (0 - c.z) * k * 0.55;
      }
    }

    this.collectCoins();
    this.collectPowers();
    this.score = Math.floor(this.distance) + this.coinCount * 10;
    this.emitHud();

    const crashed = this.checkCollisions();
    if (!crashed) {
      this.shake = Math.max(0, this.shake - dt * 2.2);
    }
  }

  // ---------- Spawning ----------

  spawnEvent() {
    const z = this.nextSpawnZ;
    const d = Math.min(1, this.distance / 1100);
    const rnd = Math.random;
    const first = this.eventCount;
    this.eventCount++;

    // Bus event: buses block one or two lanes for their full length.
    if (first >= 2 && rnd() < 0.32 + d * 0.1) {
      const two = first >= 5 && rnd() < 0.24 + d * 0.28;
      const order = shuffled([0, 1, 2], rnd);
      const blocked = two ? [order[0], order[1]] : [order[0]];
      const open = [0, 1, 2].filter((l) => !blocked.includes(l));
      let maxLen = 0;
      for (const lane of blocked) {
        const length = 8 + Math.floor(rnd() * 3) + Math.floor(d * 3);
        const skin = BUS_SKINS[Math.floor(rnd() * BUS_SKINS.length)];
        this.entities.push({
          kind: 'vehicle', type: 'bus', lane, x: LANE_X[lane], z: z - length / 2, length, halfW: 1.025, skin,
        });
        maxLen = Math.max(maxLen, length);
      }
      const coinLane = open[Math.floor(rnd() * open.length)];
      this.addCoinLine(coinLane, z + 2, z - maxLen - 2);
      if (this.powerCount === 0 ? first >= 3 : rnd() < 0.12) this.addPowerUp(coinLane, z - 0.5);
      const gap = this.speed * (0.9 + rnd() * 0.35) + 4;
      this.nextSpawnZ = z - maxLen - gap;
      return;
    }

    // Obstacle row: cars (jump), barriers (jump) and gates (roll).
    const types = [null, null, null];
    let allLanes = false;
    let jumpRow = false;
    if (first === 0) {
      types[Math.floor(rnd() * 3)] = 'barrier';
    } else if (first >= 6 && rnd() < 0.12) {
      const kind = rnd() < 0.5 ? 'barrier' : 'car';
      types[0] = types[1] = types[2] = kind;
      allLanes = true; jumpRow = true;
    } else if (first >= 10 && rnd() < 0.1) {
      types[0] = types[1] = types[2] = 'gate';
      allLanes = true;
    } else {
      const safe = Math.floor(rnd() * 3);
      const count = first >= 1 && rnd() < 0.45 + d * 0.2 ? 2 : 1;
      const lanes = shuffled([0, 1, 2], rnd).filter((l) => l !== safe).slice(0, count);
      for (const lane of lanes) {
        const r = rnd();
        if (r < (first === 1 ? 0.7 : 0.36)) types[lane] = 'barrier';
        else if (r < 0.7) types[lane] = 'car';
        else types[lane] = 'gate';
        if (types[lane] === 'barrier' || types[lane] === 'car') jumpRow = true;
      }
    }

    for (let lane = 0; lane < 3; lane++) {
      const type = types[lane];
      if (!type) continue;
      if (type === 'car') {
        const length = 3.3 + rnd() * 0.3;
        const skin = CAR_SKINS[Math.floor(rnd() * CAR_SKINS.length)];
        this.entities.push({
          kind: 'vehicle', type: 'car', lane, x: LANE_X[lane], z, length, halfW: 0.96, skin,
        });
      } else {
        this.entities.push({
          kind: 'obstacle', type, lane, x: LANE_X[lane], z,
          halfW: 0.92, halfD: type === 'barrier' ? 0.22 : 0.14,
        });
      }
    }

    if (allLanes) {
      if (jumpRow) {
        for (let lane = 0; lane < 3; lane++) {
          this.addCoinArc(lane, z, 5.2, 7, types[lane] === 'car' ? 1.6 : 1.5);
        }
      } else {
        this.addCoinLine(Math.floor(rnd() * 3), z + 5, z - 5);
      }
    } else {
      const safe = types.indexOf(null);
      this.addCoinLine(safe, z + 5, z - 5);
      for (let lane = 0; lane < 3; lane++) {
        if ((types[lane] === 'barrier' || types[lane] === 'car') && rnd() < 0.45) {
          this.addCoinArc(lane, z, 5.2, 7, types[lane] === 'car' ? 1.6 : 1.45);
        }
      }
      if (this.powerCount === 0 ? first >= 2 : rnd() < 0.12) this.addPowerUp(safe, z - 0.5);
    }
    const gap = this.speed * (0.95 + rnd() * 0.4) + 5;
    this.nextSpawnZ = z - gap;
  }

  addPowerUp(lane, z) {
    const type = this.powerCount === 0 ? 'jump' : POWER_TYPES[Math.floor(Math.random() * POWER_TYPES.length)];
    this.powerCount++;
    this.entities.push({
      kind: 'power', type, lane, x: LANE_X[lane], z, y: 1.45, phase: Math.random() * TAU, taken: false,
    });
  }

  addCoinLine(lane, zStart, zEnd) {
    const span = Math.max(0.1, zStart - zEnd);
    const count = Math.max(2, Math.round(span / 2.2) + 1);
    const step = span / (count - 1);
    for (let i = 0; i < count; i++) {
      this.entities.push({
        kind: 'coin', lane, x: LANE_X[lane], z: zStart - i * step, y: COIN_Y,
        phase: Math.random() * TAU, taken: false,
      });
    }
  }

  addCoinArc(lane, centerZ, halfSpan = 5.2, count = 7, peak = 1.45) {
    for (let i = 0; i < count; i++) {
      const s = i / (count - 1);
      this.entities.push({
        kind: 'coin', lane, x: LANE_X[lane], z: centerZ + halfSpan - 2 * halfSpan * s,
        y: COIN_Y + Math.sin(Math.PI * s) * peak, phase: Math.random() * TAU, taken: false,
      });
    }
  }

  // ---------- Pickups and collisions ----------

  collectCoins() {
    const p = this.player;
    const bottom = GROUND_Y + p.jumpY - 0.55;
    const top = GROUND_Y + p.jumpY + 2.95;
    for (const c of this.entities) {
      if (c.kind !== 'coin' || c.taken) continue;
      if (Math.abs(c.z) > 1.05 || Math.abs(c.x - p.x) > 0.95) continue;
      if (c.y < bottom || c.y > top) continue;
      c.taken = true;
      this.coinCount++;
      this.wallet++;
      this.saveWallet();
      this.audio.coin();
      if (this.onCoin) this.onCoin(this.coinCount);
      this.spawnBurst(c.x, c.y, c.z, 6, [COL.gold, COL.goldLight, COL.white], 0.11, 3.0, 2.2, 0.32, 0.5);
    }
  }

  collectPowers() {
    const p = this.player;
    for (const e of this.entities) {
      if (e.kind !== 'power' || e.taken) continue;
      if (Math.abs(e.z) > 1.15 || Math.abs(e.x - p.x) > 1.1) continue;
      e.taken = true;
      p.powers[e.type] = POWER_DURATION[e.type];
      this.audio.power();
      this.spawnBurst(e.x, e.y, e.z, 14, [POWER_COLORS[e.type], COL.white, COL.gold], 0.14, 3.4, 4.0, 0.5, 0.5);
    }
  }

  checkCollisions() {
    const p = this.player;
    if (p.powers.shield > 0) return false;
    const rolling = p.rollTimer > 0 && p.jumpY < 0.45;
    for (const e of this.entities) {
      if (e.kind === 'vehicle') {
        if (e.lane !== p.lane || Math.abs(e.z) > e.length / 2 + 0.42) continue;
        // Clearance depends on height: a normal jump clears cars only.
        // A Super Jump goes high enough to clear a bus too.
        if (e.type === 'bus') {
          if (p.jumpY < BUS_CLEAR) return this.crash('bus', e);
        } else if (p.jumpY < CAR_CLEAR) {
          return this.crash('car', e);
        }
      } else if (e.kind === 'obstacle') {
        if (e.lane !== p.lane || Math.abs(e.z) > e.halfD + 0.42) continue;
        if (e.type === 'barrier' && p.jumpY < BARRIER_CLEAR) return this.crash('barrier', e);
        // A gate needs a roll, or a Super Jump high enough to clear the top bar.
        if (e.type === 'gate' && !rolling && p.jumpY < GATE_CLEAR) return this.crash('gate', e);
      }
    }
    return false;
  }

  crash(reason, entity) {
    const p = this.player;
    const pal = this.pal || CHARACTERS[0].colors;
    this.shake = 1;
    this.score = Math.floor(this.distance) + this.coinCount * 10;
    if (this.score > this.best) {
      this.best = this.score;
      this.newBest = true;
      this.saveBest();
    }
    this.saveWallet();
    this.spawnBurst(p.x, GROUND_Y + p.jumpY + 0.95, -0.25, 28,
      [pal.hoodie, pal.pack, COL.gold, COL.white, pal.cap], 0.27, 6.2, 7.6, 1.0, 1.0);
    this.audio.crash();
    this.setState('over');
    if (this.onCrash) this.onCrash(reason, entity);
    this.emitHud(true);
    return true;
  }

  // ---------- Particles ----------

  spawnBurst(x, y, z, count, colors, size, lateral, up, life, gravity = 1) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y, z,
        vx: (Math.random() - 0.5) * lateral,
        vy: up * (0.25 + Math.random() * 0.9),
        vz: (Math.random() - 0.5) * lateral * 0.6,
        life: life * (0.7 + Math.random() * 0.5), maxLife: life,
        size: size * (0.65 + Math.random() * 0.7),
        color: colors[Math.floor(Math.random() * colors.length)], gravity,
        rx: Math.random() * TAU, ry: Math.random() * TAU, rz: Math.random() * TAU,
        sx: (Math.random() - 0.5) * 12, sy: (Math.random() - 0.5) * 12, sz: (Math.random() - 0.5) * 12,
      });
    }
  }

  spawnDust(x, z, count, size, color) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.5, y: GROUND_Y + 0.05, z: z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 1.4, vy: 0.5 + Math.random() * 1.0, vz: 1.2 + Math.random() * 2.0,
        life: 0.26 + Math.random() * 0.16, maxLife: 0.42, size: size * (0.7 + Math.random() * 0.6),
        color, gravity: 0.3, rx: Math.random() * TAU, ry: Math.random() * TAU, rz: 0,
        sx: 3, sy: 3, sz: 0,
      });
    }
  }

  updateParticles(dt, dz) {
    if (!this.particles.length) return;
    for (const p of this.particles) {
      p.life -= dt;
      p.vy -= 20 * p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt + dz;
      p.rx += p.sx * dt; p.ry += p.sy * dt; p.rz += p.sz * dt;
      const floor = GROUND_Y + p.size * 0.5;
      if (p.y < floor && p.vy < 0) {
        p.y = floor;
        p.vy = -p.vy * 0.35;
        p.vx *= 0.7; p.vz *= 0.7;
        if (Math.abs(p.vy) < 0.6) p.vy = 0;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0 && p.z < 18);
  }

  // ---------- City ----------

  buildCity() {
    const rnd = mulberry32(20261227);
    const out = [];
    for (const side of [-1, 1]) {
      let z = -WORLD_LEN / 2;
      while (z < WORLD_LEN / 2 - 0.5) {
        const remain = WORLD_LEN / 2 - z;
        let depth = 8.5 + rnd() * 5.5;
        if (remain - depth < 6.5) depth = remain;
        depth = Math.min(depth, 16);
        const width = 4.2 + rnd() * 1.8;
        const floors = 2 + Math.floor(rnd() * 4);
        const height = 2.45 + floors * 2.05 + 0.6;
        const skin = BUILDING_SKINS[Math.floor(rnd() * BUILDING_SKINS.length)];
        out.push({
          side, x: side * (9.6 + width / 2), width, depth, zc: z + depth / 2,
          height, floors, skin, seed: Math.floor(rnd() * 997), awning: rnd() < 0.75,
        });
        z += depth;
        if (rnd() < 0.65) z += 1.0 + rnd() * 1.4;
      }
    }
    return out;
  }

  // ---------- Rendering ----------

  render(time) {
    const r = this.renderer;
    r.begin();
    const p = this.player;
    this.drawWorld();
    this.drawEntities(time);
    this.drawParticles();
    this.drawPlayer(time);

    const shake = this.shake;
    // On tall, narrow screens, pull the camera back so the outer lanes stay in view.
    const narrow = clamp((0.8 - r.aspect) / 0.35, 0, 1);
    // The camera stays still while the runner runs. Only the jump and a crash move it.
    const camPos = [
      this.camX + Math.sin(time * 73) * shake * 0.22,
      5.65 + narrow * 0.65 + p.jumpY * 0.26 + Math.cos(time * 67) * shake * 0.16,
      9.6 + narrow * 2.4 + Math.abs(shake) * 0.25,
    ];
    const target = [this.camX * 1.25, 1.92 + p.jumpY * 0.31, -9.0 + narrow * 1.2];
    r.present(camPos, target, time);
  }

  drawWorld() {
    const r = this.renderer;
    const scroll = this.distance % WORLD_LEN;
    const roadZ = -70;
    const roadLen = 320;

    // City ground and asphalt road.
    r.box(0, -0.35, -70, 300, 0.7, 420, COL.ground);
    r.box(0, -0.02, roadZ, 9.0, 0.1, roadLen, COL.road);

    // Solid edge lines.
    for (const s of [-1, 1]) {
      r.box(s * 4.25, 0.035, roadZ, 0.14, 0.02, roadLen, COL.edgeLine);
    }
    // Dashed lane lines scroll toward the camera, the same way as cars and coins.
    const off = this.distance % DASH_GAP;
    for (let z = -174 + off; z < 56; z += DASH_GAP) {
      for (const x of [-1.2, 1.2]) {
        r.box(x, 0.035, z, 0.14, 0.02, DASH_LEN, COL.laneLine);
      }
    }
    // Zebra crossings pass by now and then.
    const coff = this.distance % CROSS_GAP;
    for (let z = -178 + coff; z < 56; z += CROSS_GAP) {
      for (let i = 0; i < 7; i++) {
        r.box(-3.6 + i * 1.2, 0.032, z, 0.62, 0.02, 2.6, COL.crosswalk);
      }
    }

    // Sidewalks with curbs.
    for (const side of [-1, 1]) {
      r.box(side * 9.75, 0.13, roadZ, 10.5, 0.36, roadLen, COL.sidewalk);
      r.box(side * 4.62, 0.18, roadZ, 0.3, 0.4, roadLen, COL.curb);
      r.box(side * 15.1, 0.14, roadZ, 0.7, 0.36, roadLen, COL.curbOuter);
    }

    // City blocks on both sides.
    for (const b of this.city) {
      const zc = wrapZ(b.zc + scroll);
      if (zc > 28) continue;
      const baseY = 0.30;
      const halfD = b.depth / 2;
      const halfW = b.width / 2;
      const topY = baseY + b.height;
      r.box(b.x, baseY + b.height / 2, zc, b.width, b.height, b.depth, b.skin.body);
      r.box(b.x, topY + 0.15, zc, b.width + 0.3, 0.3, b.depth + 0.3, b.skin.trim);
      r.box(b.x + b.side * b.width * 0.16, topY + 0.75, zc - b.depth * 0.16,
        b.width * 0.42, 0.9, b.depth * 0.32, b.skin.body);
      r.box(b.x, topY + 1.03, zc - b.depth * 0.16, b.width * 0.42 + 0.16, 0.14, b.depth * 0.32 + 0.16, b.skin.trim);

      // Ground floor storefront.
      r.box(b.x, baseY + 1.12, zc + halfD + 0.035, b.width * 0.62, 1.65, 0.07, COL.storeGlass);
      r.box(b.x - b.width * 0.12, baseY + 1.42, zc + halfD + 0.075, b.width * 0.14, 0.95, 0.03, COL.glassA);
      if (b.awning) {
        r.box(b.x, baseY + 2.42, zc + halfD + 0.38, b.width * 0.86, 0.14, 1.0, b.skin.accent);
      }

      // Windows on the front and on the side that faces the road.
      const sideWinX = b.x - b.side * (halfW + 0.035);
      for (let row = 0; row < b.floors; row++) {
        const wy = baseY + 3.35 + row * 2.05;
        for (let c = 0; c < 2; c++) {
          const wx = b.x + (c === 0 ? -1 : 1) * b.width * 0.23;
          const kf = (b.seed + row * 7 + c * 5) % 7;
          const cf = kf === 0 || kf === 1 ? COL.warmWin : (kf === 2 || kf === 3 ? COL.glassA : COL.glassB);
          r.box(wx, wy, zc + halfD + 0.035, b.width * 0.28, 0.95, 0.07, cf);
          const zcol = zc + (c === 0 ? -1 : 1) * b.depth * 0.23;
          const ks = (b.seed + row * 5 + c * 7 + 3) % 7;
          const cs = ks === 0 || ks === 1 ? COL.warmWin : (ks === 2 || ks === 3 ? COL.glassA : COL.glassB);
          r.box(sideWinX, wy, zcol, 0.07, 0.95, b.depth * 0.28, cs);
        }
      }
    }

    // Lamp posts.
    for (let z0 = -148; z0 < 160; z0 += 26) {
      const z = wrapZ(z0 + scroll);
      if (z > 25) continue;
      for (const side of [-1, 1]) {
        r.box(side * 5.05, 3.1, z, 0.13, 5.6, 0.13, COL.pole);
        r.box(side * 4.44, 5.86, z, 1.25, 0.12, 0.12, COL.pole);
        r.box(side * 3.92, 5.75, z, 0.5, 0.13, 0.3, COL.lamp);
      }
    }

    // Overhead road-sign gantries.
    for (let z0 = -136; z0 < 160; z0 += 46) {
      const z = wrapZ(z0 + scroll);
      if (z > 25) continue;
      // Raised high so a Super Jump never clips the beam or the sign.
      r.box(-4.95, 5.7, z, 0.24, 11.2, 0.24, COL.gantry);
      r.box(4.95, 5.7, z, 0.24, 11.2, 0.24, COL.gantry);
      r.box(0, 11.3, z, 10.4, 0.42, 0.34, COL.gantry);
      r.box(0, 11.1, z, 10.4, 0.1, 0.38, COL.gantryAccent);
      r.box(0, 10.2, z, 3.8, 1.25, 0.16, COL.signGreen);
      r.box(0, 10.47, z + 0.09, 2.6, 0.17, 0.06, COL.white);
      r.box(-0.4, 10.03, z + 0.09, 1.8, 0.14, 0.06, COL.white);
    }
  }

  drawEntities(time) {
    for (const e of this.entities) {
      if (e.kind === 'vehicle') {
        if (e.type === 'bus') this.drawBus(e);
        else this.drawCar(e);
      } else if (e.kind === 'coin') {
        this.drawCoin(e, time);
      } else if (e.kind === 'power') {
        this.drawPowerUp(e, time);
      } else if (e.kind === 'obstacle') {
        this.drawObstacle(e, time);
      }
    }
  }

  drawBus(e) {
    const r = this.renderer;
    const x = e.x, zc = e.z, L = e.length, front = zc + L / 2, hw = e.halfW, skin = e.skin;
    r.shadow(x, zc, 2.45, L * 0.96, 0.25);
    // Chassis and wheels.
    r.box(x, 0.6, zc, 1.86, 0.34, L - 0.6, COL.busDark);
    for (const az of [front - 1.9, zc - L / 2 + 1.9]) {
      for (const s of [-1, 1]) {
        r.cylinder(x + s * (hw - 0.04), 0.44, az, 0.82, 0.26, 0.82, COL.tyre, 0, 0, Math.PI / 2);
        r.cylinder(x + s * (hw + 0.05), 0.44, az, 0.38, 0.12, 0.38, COL.hub, 0, 0, Math.PI / 2);
      }
    }
    // Body, roof and accent stripe.
    r.box(x, 1.78, zc, 2.04, 2.26, L, skin.body);
    r.box(x, 1.5, zc, 2.06, 0.16, L + 0.02, skin.accent);
    r.box(x, 2.95, zc, 1.86, 0.2, L - 0.5, COL.busRoof);
    // Front face.
    r.box(x, 2.2, front + 0.04, 1.5, 0.95, 0.08, COL.busWindow);
    r.box(x - 0.3, 2.38, front + 0.085, 0.52, 0.11, 0.03, COL.glassA, 0, 0, -0.55);
    r.box(x, 2.8, front + 0.05, 1.25, 0.2, 0.08, COL.busDark);
    r.box(x, 2.8, front + 0.095, 0.8, 0.08, 0.02, COL.headlight);
    for (const s of [-1, 1]) r.box(x + s * 0.68, 1.2, front + 0.06, 0.28, 0.2, 0.08, COL.headlight);
    r.box(x, 0.72, front + 0.05, 1.94, 0.26, 0.14, COL.busDark);

    // Side windows.
    const n = Math.max(3, Math.floor((L - 2.8) / 2.0));
    const start = zc - L / 2 + 1.6;
    const span = (L - 3.2) / n;
    for (let i = 0; i < n; i++) {
      const zw = start + (i + 0.5) * span;
      for (const s of [-1, 1]) {
        const lit = (i + (s === 1 ? 2 : 0)) % 5 === 0;
        r.box(x + s * (hw + 0.035), 2.15, zw, 0.07, 0.8, Math.min(1.35, span * 0.78),
          lit ? COL.busWindowLit : COL.busWindow);
      }
    }
  }

  drawCar(e) {
    const r = this.renderer;
    const x = e.x, zc = e.z, L = e.length, front = zc + L / 2, hw = e.halfW, skin = e.skin;
    r.shadow(x, zc, 2.1, L * 1.0, 0.2);
    // Wheels.
    for (const az of [front - 0.85, zc - L / 2 + 0.85]) {
      for (const s of [-1, 1]) {
        r.cylinder(x + s * (hw - 0.02), 0.3, az, 0.6, 0.22, 0.6, COL.tyre, 0, 0, Math.PI / 2);
        r.cylinder(x + s * (hw + 0.05), 0.3, az, 0.27, 0.1, 0.27, COL.hub, 0, 0, Math.PI / 2);
      }
    }
    // Lower body and dark sill.
    r.box(x, 0.56, zc, 1.92, 0.4, L, skin.body);
    r.box(x, 0.36, zc, 1.94, 0.14, L - 0.1, COL.busDark);
    r.box(x, 0.64, zc, 1.94, 0.07, L * 0.86, skin.accent);
    // Cabin with glass and roof (top at y = 0.99, below CAR_CLEAR).
    const cabL = L * 0.52;
    const cabZ = zc - L * 0.06;
    r.box(x, 0.84, cabZ, 1.7, 0.22, cabL, COL.carGlass);
    r.box(x, 0.96, cabZ, 1.78, 0.06, cabL + 0.14, skin.body);
    // Front and rear details.
    for (const s of [-1, 1]) {
      r.box(x + s * 0.62, 0.6, front + 0.03, 0.34, 0.13, 0.06, COL.headlight);
      r.box(x + s * 0.62, 0.6, zc - L / 2 - 0.03, 0.34, 0.13, 0.06, COL.red);
    }
    r.box(x, 0.36, front + 0.04, 1.9, 0.16, 0.12, COL.busDark);
  }

  drawCoin(c, time) {
    const r = this.renderer;
    const spin = time * 4.4 + c.phase;
    const y = c.y + Math.sin(time * 3.2 + c.phase) * 0.08;
    const nx = Math.sin(spin), nz = Math.cos(spin);
    const q = Math.PI / 2;
    r.cylinder(c.x, y, c.z, 0.84, 0.14, 0.84, COL.gold, q, spin, 0);
    r.cylinder(c.x + nx * 0.06, y, c.z + nz * 0.06, 0.6, 0.11, 0.6, COL.goldLight, q, spin, 0);
    r.cylinder(c.x + nx * 0.095, y, c.z + nz * 0.095, 0.31, 0.07, 0.31, COL.goldDark, q, spin, 0);
    if (c.z > -60) r.shadow(c.x, c.z, 0.5, 0.3, 0.12);
  }

  drawPowerUp(e, time) {
    const r = this.renderer;
    const def = POWER_COLORS[e.type];
    const y = e.y + Math.sin(time * 3 + e.phase) * 0.12;
    const spin = time * 2.4 + e.phase;
    const cs = Math.cos(spin), sn = Math.sin(spin);
    r.shadow(e.x, e.z, 0.95, 0.55, 0.16);
    // A flat glow ring under the cube.
    r.cylinder(e.x, y - 0.7, e.z, 0.95, 0.08, 0.95, def, 0, spin, 0);
    // Core cube.
    r.box(e.x, y, e.z, 0.86, 0.86, 0.86, def, 0, spin, 0.36);
    // White glyph bars that turn with the cube. Each bar is 1.0 deep, so it shows on both faces.
    const glyph = (lx, ly, sx, sy, rz = 0) => {
      r.box(e.x + lx * cs, y + ly, e.z - lx * sn, sx, sy, 1.0, COL.white, 0, spin, rz + 0.36);
    };
    if (e.type === 'jump') {
      glyph(0, -0.15, 0.17, 0.34);
      glyph(-0.17, 0.12, 0.3, 0.13, 0.72);
      glyph(0.17, 0.12, 0.3, 0.13, -0.72);
    } else if (e.type === 'magnet') {
      glyph(-0.2, 0.04, 0.13, 0.42);
      glyph(0.2, 0.04, 0.13, 0.42);
      glyph(0, -0.15, 0.53, 0.13);
    } else {
      glyph(0, 0, 0.52, 0.14);
      glyph(0, 0, 0.14, 0.52);
    }
  }

  drawObstacle(e, time) {
    const r = this.renderer;
    const x = e.x, z = e.z;
    const pulse = 0.82 + 0.18 * Math.sin(time * 8 + z * 0.7);
    if (e.type === 'barrier') {
      r.shadow(x, z, 2.05, 0.55, 0.22);
      for (const s of [-1, 1]) {
        const px = x + s * 0.86;
        r.box(px, GROUND_Y + 0.04, z, 0.36, 0.08, 0.46, COL.busDark);
        r.box(px, 0.52, z, 0.13, 0.9, 0.13, COL.barrierDark);
        r.box(px, 1.02, z, 0.14 * pulse, 0.14 * pulse, 0.16, COL.amber);
      }
      r.box(x, 0.91, z, 1.86, 0.38, 0.18, COL.barrierWhite);
      for (let i = 0; i < 5; i++) {
        r.box(x + (i - 2) * 0.368, 0.91, z, 0.368, 0.38, 0.19, i % 2 === 0 ? COL.barrierRed : COL.barrierWhite);
      }
    } else {
      r.shadow(x, z, 2.1, 0.5, 0.2);
      for (const s of [-1, 1]) {
        const px = x + s * 0.92;
        r.box(px, GROUND_Y + 0.04, z, 0.32, 0.08, 0.44, COL.busDark);
        r.box(px, 1.34, z, 0.12, 2.54, 0.12, COL.gateDark);
      }
      r.box(x, 2.4, z, 2.06, 0.42, 0.22, COL.gateBar);
      for (let i = 0; i < 3; i++) {
        r.box(x + (i - 1) * 0.62, 2.4, z, 0.22, 0.42, 0.235, COL.gateStripe);
      }
      r.box(x, 2.0, z + 0.13, 0.94, 0.4, 0.08, COL.gateSign);
      r.box(x - 0.14, 2.03, z + 0.175, 0.36, 0.085, 0.035, COL.white, 0, 0, -0.72);
      r.box(x + 0.14, 2.03, z + 0.175, 0.36, 0.085, 0.035, COL.white, 0, 0, 0.72);
      for (const s of [-1, 1]) {
        r.box(x + s * 0.84, 2.4, z + 0.12, 0.16 * pulse, 0.16 * pulse, 0.08, COL.red);
      }
    }
  }

  drawParticles() {
    const r = this.renderer;
    for (const p of this.particles) {
      const k = Math.min(1, p.life / Math.max(0.001, p.maxLife * 0.35));
      const s = p.size * k;
      if (s < 0.01) continue;
      r.box(p.x, p.y, p.z, s, s, s, p.color, p.rx, p.ry, p.rz);
    }
  }

  drawPlayer(time = 0) {
    const r = this.renderer;
    const p = this.player;
    const pal = this.pal || COL;
    const active = this.state === 'playing' || this.state === 'menu';
    const rolling = p.rollTimer > 0;

    let legL, legR, armL, armR;
    if (rolling) {
      legL = 1.0; legR = -1.0; armL = -0.95; armR = 0.95;
    } else if (!p.grounded) {
      legL = -0.55; legR = 0.45; armL = -2.35; armR = -2.35;
    } else {
      const spd = this.state === 'menu' ? 16 : this.speed;
      const amp = active ? 0.95 * Math.min(1, spd / 18) : 0;
      const sw = Math.sin(p.runPhase) * amp;
      legL = sw; legR = -sw; armL = -sw * 0.95; armR = sw * 0.95;
    }

    const lean = clamp(-(LANE_X[p.lane] - p.x) * 0.09, -0.2, 0.2);
    const rollU = rolling ? 1 - p.rollTimer / ROLL_TIME : 0;
    const rot = rollU * TAU;
    const comp = rolling ? Math.min(1, Math.min(rollU, 1 - rollU) * 7) : 0;
    const scaleY = 1 - 0.45 * comp;
    const pivotY = 0.75;
    const fwd = active ? (p.grounded ? -0.1 : -0.04) : 0;

    // Root = Translate(player) * ForwardLean * Lean * RollPivot * TuckScale(about ground)
    mat4Compose(this._tA, 0, pivotY, 0, -rot, 0, 0, 1, 1, 1);
    mat4Compose(this._tB, 0, -pivotY, 0, 0, 0, 0, 1, scaleY, 1);
    mat4Multiply(this._m, this._tA, this._tB);
    mat4Compose(this._tA, p.x, GROUND_Y + p.jumpY, 0, fwd, 0, lean, 1, 1, 1);
    mat4Multiply(this._root, this._tA, this._m);

    const part = (px, py, pz, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) => {
      mat4Compose(this._tA, px, py, pz, rx, ry, rz, sx, sy, sz);
      mat4Multiply(this._m, this._root, this._tA);
      r.boxes.add(this._m, color, 1);
    };
    const rotX = (y, z, a) => {
      const c = Math.cos(a), s = Math.sin(a);
      return [y * c - z * s, y * s + z * c];
    };

    // Soft shadow under the runner.
    const jf = 1 - Math.min(p.jumpY * 0.22, 0.5);
    r.shadow(p.x, -0.06, 1.15 * jf, 0.8 * jf, 0.27 * jf);

    // Orbiting spark cubes show active power-ups.
    const activePowers = POWER_TYPES.filter((type) => p.powers[type] > 0);
    if (activePowers.length) {
      const cy = GROUND_Y + p.jumpY + 1.35;
      const total = activePowers.length * 3;
      for (let i = 0; i < total; i++) {
        const type = activePowers[i % activePowers.length];
        const a = time * 2.8 + (i / total) * TAU;
        const s = 0.13 + 0.03 * Math.sin(time * 8 + i);
        r.box(p.x + Math.cos(a) * 1.05, cy + Math.sin(a * 2 + i) * 0.2, -0.05 + Math.sin(a) * 0.8,
          s, s, s, POWER_COLORS[type], a * 2, a, a);
      }
    }

    // Legs and shoes.
    const leg = (x, angle) => {
      const py = 0.98;
      let o = rotX(-0.36, 0, angle);
      part(x, py + o[0], o[1], 0.26, 0.74, 0.3, pal.pants, angle);
      o = rotX(-0.81, -0.09, angle);
      part(x, py + o[0], o[1], 0.29, 0.19, 0.46, pal.shoe, angle);
      o = rotX(-0.885, -0.09, angle);
      part(x, py + o[0], o[1], 0.3, 0.06, 0.48, pal.sole, angle);
    };
    leg(-0.19, legL);
    leg(0.19, legR);

    // Hoodie, waist and backpack.
    part(0, 1.56, 0.02, 0.78, 0.88, 0.46, pal.hoodie);
    part(0, 1.145, 0.02, 0.72, 0.14, 0.44, pal.hoodieDark);
    part(0, 1.59, 0.36, 0.56, 0.64, 0.26, pal.pack);
    part(0, 1.45, 0.50, 0.4, 0.28, 0.08, pal.packLight);
    part(0, 1.47, 0.545, 0.22, 0.12, 0.02, COL.white);
    part(0, 1.94, 0.35, 0.22, 0.10, 0.12, pal.packDark);
    part(0, 1.99, 0.22, 0.5, 0.16, 0.15, pal.hoodieDark);

    // Arms and hands.
    const arm = (x, angle) => {
      const py = 1.88;
      let o = rotX(-0.31, 0, angle);
      part(x, py + o[0], o[1], 0.25, 0.64, 0.29, pal.hoodie, angle);
      o = rotX(-0.69, 0, angle);
      part(x, py + o[0], o[1], 0.21, 0.2, 0.24, pal.skin, angle);
    };
    arm(-0.48, armL);
    arm(0.48, armR);

    // Head, hair and cap.
    part(0, 2.04, 0.02, 0.24, 0.14, 0.24, pal.skin);
    part(0, 2.23, 0, 0.5, 0.5, 0.48, pal.skin);
    part(-0.27, 2.23, 0, 0.06, 0.15, 0.15, pal.skin);
    part(0.27, 2.23, 0, 0.06, 0.15, 0.15, pal.skin);
    part(0, 2.31, 0.25, 0.52, 0.32, 0.08, pal.hair);
    part(0, 2.55, 0.02, 0.56, 0.2, 0.54, pal.cap);
    part(0, 2.49, -0.35, 0.5, 0.07, 0.3, pal.cap);
  }
}
