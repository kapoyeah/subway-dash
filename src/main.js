import { Game, CHARACTERS } from './game.js';
import { AudioFX } from './audio.js';

const $ = (id) => document.getElementById(id);

const el = {
  canvas: $('game'),
  menu: $('menu'),
  pauseOverlay: $('pauseOverlay'),
  overOverlay: $('overOverlay'),
  shopOverlay: $('shopOverlay'),
  noglOverlay: $('noglOverlay'),
  playBtn: $('playBtn'),
  pauseBtn: $('pauseBtn'),
  resumeBtn: $('resumeBtn'),
  pauseRestartBtn: $('pauseRestartBtn'),
  restartBtn: $('restartBtn'),
  shopBtn: $('shopBtn'),
  overShopBtn: $('overShopBtn'),
  shopCloseBtn: $('shopCloseBtn'),
  characterGrid: $('characterGrid'),
  shopWallet: $('shopWallet'),
  menuWallet: $('menuWallet'),
  soundBtn: $('soundBtn'),
  powerHud: $('powerHud'),
  score: $('score'),
  coins: $('coins'),
  best: $('best'),
  finalScore: $('finalScore'),
  finalCoins: $('finalCoins'),
  finalBest: $('finalBest'),
  newBest: $('newBest'),
  flash: $('flash'),
};

const fmt = (n) => Math.floor(n).toLocaleString('en-US');
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

const audio = new AudioFX();
let game = null;
let shopOpener = null;

function updateSoundButton() {
  const muted = audio.muted;
  el.soundBtn.classList.toggle('is-muted', muted);
  el.soundBtn.setAttribute('aria-pressed', String(muted));
  const label = muted ? 'Unmute sound' : 'Mute sound';
  el.soundBtn.setAttribute('aria-label', label);
  el.soundBtn.title = label;
}

function bumpCoins() {
  el.coins.classList.remove('bump');
  void el.coins.offsetWidth;
  el.coins.classList.add('bump');
}

// ---------- Power-up HUD ----------

const powerEls = new Map();

function renderPowers(powers) {
  const seen = new Set();
  for (const pw of powers || []) {
    seen.add(pw.type);
    let node = powerEls.get(pw.type);
    if (!node) {
      node = document.createElement('div');
      node.className = `power-chip power-${pw.type}`;
      const icon = document.createElement('i');
      icon.className = 'power-icon';
      icon.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span');
      name.textContent = pw.name;
      const bar = document.createElement('span');
      bar.className = 'power-bar';
      const fill = document.createElement('b');
      bar.appendChild(fill);
      node.append(icon, name, bar);
      el.powerHud.appendChild(node);
      powerEls.set(pw.type, node);
    }
    const fill = node.querySelector('b');
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, (pw.remain / pw.total) * 100))}%`;
  }
  for (const [type, node] of powerEls) {
    if (!seen.has(type)) {
      node.remove();
      powerEls.delete(type);
    }
  }
}

// ---------- Character shop ----------

function avatarSvg(c) {
  const k = c.colors;
  return '<svg viewBox="0 0 64 64" aria-hidden="true">'
    + `<rect x="17" y="34" width="30" height="20" rx="8" fill="${hex(k.hoodie)}"/>`
    + `<rect x="24" y="51" width="6" height="10" rx="2" fill="${hex(k.pants)}"/>`
    + `<rect x="34" y="51" width="6" height="10" rx="2" fill="${hex(k.pants)}"/>`
    + `<rect x="22" y="58" width="10" height="4" rx="2" fill="${hex(k.shoe)}"/>`
    + `<rect x="32" y="58" width="10" height="4" rx="2" fill="${hex(k.shoe)}"/>`
    + `<rect x="40" y="37" width="6" height="13" rx="3" fill="${hex(k.pack)}"/>`
    + `<circle cx="32" cy="24" r="12" fill="${hex(k.skin)}"/>`
    + `<path d="M19 23a13 13 0 0 1 26 0v1H19z" fill="${hex(k.cap)}"/>`
    + `<rect x="31" y="22" width="16" height="4" rx="2" fill="${hex(k.cap)}"/>`
    + `<rect x="25.5" y="21" width="13" height="4" rx="2" fill="${hex(k.hoodieDark)}"/>`
    + '</svg>';
}

function renderShop() {
  if (!game) return;
  el.shopWallet.textContent = fmt(game.wallet);
  el.menuWallet.textContent = fmt(game.wallet);
  const parts = [];
  for (const c of CHARACTERS) {
    const owned = game.owned.includes(c.id);
    const selected = game.selected === c.id;
    const afford = game.wallet >= c.price;
    const cls = 'char-card' + (selected ? ' is-selected' : owned ? ' is-owned' : ' is-locked');
    const tag = selected ? 'Selected' : owned ? 'Owned' : 'New runner';
    let btn;
    if (selected) {
      btn = '<button class="btn char-btn char-btn-current" type="button" disabled>Selected</button>';
    } else if (owned) {
      btn = `<button class="btn btn-ghost char-btn" type="button" data-id="${c.id}">Use</button>`;
    } else {
      btn = `<button class="btn btn-primary char-btn" type="button" data-id="${c.id}"${afford ? '' : ' disabled'}>Buy <i class="coin-dot"></i> ${fmt(c.price)}</button>`;
    }
    parts.push(`<article class="${cls}"><div class="char-avatar">${avatarSvg(c)}</div>`
      + `<h3>${c.name}</h3><span class="char-tag">${tag}</span>${btn}</article>`);
  }
  el.characterGrid.innerHTML = parts.join('');
}

function openShop(opener) {
  shopOpener = opener || null;
  el.shopOverlay.hidden = false;
  renderShop();
  audio.ensure();
  audio.click();
  focusSoon(el.shopCloseBtn);
}

function closeShop() {
  if (el.shopOverlay.hidden) return;
  el.shopOverlay.hidden = true;
  audio.click();
  const back = shopOpener && !shopOpener.hidden ? shopOpener : el.shopBtn;
  if (game && game.state === 'over') focusSoon(el.restartBtn);
  else focusSoon(back);
}

el.characterGrid.addEventListener('click', (e) => {
  const btn = e.target instanceof Element ? e.target.closest('button[data-id]') : null;
  if (!btn || btn.disabled || !game) return;
  const id = btn.dataset.id;
  audio.ensure();
  if (game.owned.includes(id)) {
    if (game.selectCharacter(id)) {
      audio.click();
      renderShop();
    }
  } else if (game.buyCharacter(id)) {
    audio.coin();
    renderShop();
  }
});

// ---------- Game state -> UI ----------

function applyState(state, g) {
  document.body.className = `state-${state}`;
  el.menu.hidden = state !== 'menu';
  el.pauseOverlay.hidden = state !== 'paused';
  el.overOverlay.hidden = state !== 'over';
  el.noglOverlay.hidden = true;
  if (state !== 'menu' && state !== 'over') el.shopOverlay.hidden = true;

  if (state === 'over') {
    el.finalScore.textContent = fmt(g.score);
    el.finalCoins.textContent = fmt(g.coinCount);
    el.finalBest.textContent = fmt(g.best);
    el.newBest.hidden = !g.newBest;
    focusSoon(el.restartBtn);
  } else if (state === 'paused') {
    focusSoon(el.resumeBtn);
  } else if (state === 'playing') {
    focusSoon(el.canvas);
  } else if (state === 'menu') {
    renderShop();
  }
}

function focusSoon(node) {
  window.setTimeout(() => {
    try { node.focus({ preventScroll: true }); } catch { /* older browsers */ }
  }, 40);
}

function beginRun() {
  if (!game) return;
  audio.ensure();
  audio.click();
  game.start();
}

function showNoGL(err) {
  if (err) console.error(err);
  document.body.className = 'state-nogl';
  el.menu.hidden = true;
  el.pauseOverlay.hidden = true;
  el.overOverlay.hidden = true;
  el.shopOverlay.hidden = true;
  el.noglOverlay.hidden = false;
}

function boot() {
  updateSoundButton();
  try {
    game = new Game(el.canvas, audio);
  } catch (err) {
    showNoGL(err);
    return;
  }

  game.onHud = (hud) => {
    el.score.textContent = fmt(hud.score);
    el.coins.textContent = fmt(hud.coins);
    el.best.textContent = fmt(hud.best);
    el.menuWallet.textContent = fmt(hud.wallet);
    el.shopWallet.textContent = fmt(hud.wallet);
    renderPowers(hud.powers);
  };
  game.onCoin = bumpCoins;
  game.onCrash = () => {
    el.flash.classList.remove('hit');
    void el.flash.offsetWidth;
    el.flash.classList.add('hit');
  };
  game.onStateChange = (state) => applyState(state, game);

  window.__subwayDash = game;
  window.__subwayAudio = audio;
  game.emitHud(true);
  renderShop();
  game.startLoop();
}

// ---------- Buttons ----------

el.playBtn.addEventListener('click', beginRun);
el.restartBtn.addEventListener('click', beginRun);
el.pauseRestartBtn.addEventListener('click', beginRun);

el.shopBtn.addEventListener('click', () => openShop(el.shopBtn));
el.overShopBtn.addEventListener('click', () => openShop(el.overShopBtn));
el.shopCloseBtn.addEventListener('click', closeShop);

el.pauseBtn.addEventListener('click', () => {
  if (!game || game.state !== 'playing') return;
  audio.ensure();
  audio.click();
  game.pause();
});

el.resumeBtn.addEventListener('click', () => {
  if (!game || game.state !== 'paused') return;
  audio.ensure();
  audio.click();
  game.resume();
});

el.soundBtn.addEventListener('click', () => {
  audio.ensure();
  audio.toggleMuted();
  updateSoundButton();
  if (!audio.muted) audio.click();
});

// ---------- Keyboard ----------

window.addEventListener('keydown', (e) => {
  if (!game) return;
  const k = e.key === 'Spacebar' ? ' ' : e.key;

  if (!el.shopOverlay.hidden) {
    if (k === 'Escape') {
      e.preventDefault();
      closeShop();
    }
    return;
  }

  if (k === 'p' || k === 'P' || k === 'Escape') {
    if (game.state === 'playing') {
      e.preventDefault();
      audio.click();
      game.pause();
    } else if (game.state === 'paused') {
      e.preventDefault();
      audio.ensure();
      audio.click();
      game.resume();
    }
    return;
  }

  if ((k === 'Enter' || k === ' ') && (game.state === 'menu' || game.state === 'over')) {
    if (e.target instanceof Element && e.target.closest('button')) return;
    e.preventDefault();
    if (!e.repeat) beginRun();
    return;
  }

  if (game.state !== 'playing') return;

  const controls = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'];
  if (!controls.includes(k)) return;
  e.preventDefault();
  if (e.repeat) return;
  audio.ensure();

  switch (k) {
    case 'ArrowLeft': case 'a': case 'A': game.moveLane(-1); break;
    case 'ArrowRight': case 'd': case 'D': game.moveLane(1); break;
    case 'ArrowUp': case 'w': case 'W': case ' ': game.jump(); break;
    case 'ArrowDown': case 's': case 'S': game.roll(); break;
    default: break;
  }
});

// ---------- Swipe / drag ----------

let swipe = null;

window.addEventListener('pointerdown', (e) => {
  if (!game || game.state !== 'playing') return;
  if (e.target instanceof Element && e.target.closest('button')) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
});

window.addEventListener('pointermove', (e) => {
  if (!swipe || e.pointerId !== swipe.id || !game) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.max(ax, ay) < 26) return;
  swipe = null;
  if (ax > ay) game.moveLane(dx > 0 ? 1 : -1);
  else if (dy < 0) game.jump();
  else game.roll();
});

const endSwipe = (e) => {
  if (swipe && e.pointerId === swipe.id) swipe = null;
};
window.addEventListener('pointerup', endSwipe);
window.addEventListener('pointercancel', endSwipe);

// ---------- Lifecycle ----------

window.addEventListener('resize', () => { if (game) game.resize(); });
window.addEventListener('orientationchange', () => {
  window.setTimeout(() => { if (game) game.resize(); }, 150);
});
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', () => { if (game) game.resize(); });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && game.state === 'playing') game.pause();
});
window.addEventListener('pagehide', () => { if (game) game.saveWallet(); });
el.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

boot();
