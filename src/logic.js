// LOGIC START
const PHYS = { SPEED: 10.5, G: 100, JUMP: 21, PAD: 28.5, ORB: 20, S: 0.9, DT: 1 / 240, BUF: 0.12 };

// Rows: y=5 (top) .. y=0, then ground row ('=' ground, ' ' pit)
// ^ spike  v ceiling spike  , small spike  # block  - slab  p pad  o orb
const SECTIONS = [
  [ // 1. warm-up
    "                                                          ",
    "                                                          ",
    "                                                          ",
    "                                                          ",
    "                                                          ",
    "              ^            ^           ^^          ^      ",
    "=========================================================="],
  [ // 2. blocks and stairs
    "                                                          ",
    "                                                          ",
    "                                                          ",
    "                               ##                         ",
    "               #          ##   ##                         ",
    "      ##     ^^#     ##   ##^^^##       ^^      #^^#      ",
    "=========================================================="],
  [ // 3. pads and orbs
    "                                                          ",
    "                                                          ",
    "                                                          ",
    "                        ###       o              ###      ",
    "                                                          ",
    "      p^^^^         p ^^^^^^   ^^^^^^^       p^^^^^^      ",
    "=========================================================="],
  [ // 4. pits and platforms
    "                                                          ",
    "                                                          ",
    "                                                          ",
    "                            --          --                ",
    "               --      --                     ,,          ",
    "        #           #                        ####         ",
    "=====      ======  ====    =    ===    ===    ====   ====="],
  [ // 5. ceiling spikes and orb chain
    "                                                          ",
    "                                                          ",
    "            vvvvvv                                        ",
    "                        o   o   o   o   o                 ",
    "          ########                                        ",
    "    ^^  #              ^^^^^^^^^^^^^^^^^^^^               ",
    "=========================================================="],
  [ // 6. finale
    "                                                          ",
    "                                                          ",
    "                                                          ",
    "                       ##             ##                  ",
    "                  ##   ##             ##                  ",
    "    ^    ^    ^   ##^^^##^^^^     p   ##^^^^^   ^^^    ^  ",
    "=========================================================="],
  [ // 7. runout
    "                                   ",
    "                                   ",
    "                                   ",
    "                                   ",
    "                                   ",
    "                                   ",
    "==================================="],
];

function buildLevel(sections) {
  const objs = [];
  let off = 0;
  const groundCols = [];
  for (const sec of sections) {
    const w = Math.max(...sec.map(r => r.length));
    for (let r = 0; r < 6; r++) {
      const row = sec[r].padEnd(w, ' ');
      const y = 5 - r;
      for (let c = 0; c < w; c++) {
        const ch = row[c], x = off + c;
        if (ch === ' ') continue;
        if (ch === '#') objs.push({ t: 'block', x, y, x0: x, x1: x + 1, y0: y, y1: y + 1 });
        else if (ch === '-') objs.push({ t: 'block', x, y, x0: x, x1: x + 1, y0: y + 0.55, y1: y + 1, slab: 1 });
        else if (ch === '^') objs.push({ t: 'spike', x, y, x0: x + 0.36, x1: x + 0.64, y0: y, y1: y + 0.55 });
        else if (ch === ',') objs.push({ t: 'spike', x, y, small: 1, x0: x + 0.36, x1: x + 0.64, y0: y, y1: y + 0.3 });
        else if (ch === 'v') objs.push({ t: 'spike', x, y, down: 1, x0: x + 0.36, x1: x + 0.64, y0: y + 0.45, y1: y + 1 });
        else if (ch === 'p') objs.push({ t: 'pad', x, y, x0: x + 0.1, x1: x + 0.9, y0: y, y1: y + 0.25 });
        else if (ch === 'o') objs.push({ t: 'orb', x, y, cx: x + 0.5, cy: y + 0.5, x0: x - 0.1, x1: x + 1.1, y0: y - 0.1, y1: y + 1.1 });
      }
    }
    const g = sec[6].padEnd(w, '=');
    for (let c = 0; c < w; c++) groundCols.push(g[c] === '=');
    off += w;
  }
  const len = off;
  // ground as solid columns (pits are missing columns); extend before and after
  for (let c = -40; c < len + 60; c++) {
    if (c < 0 || c >= len || groundCols[c]) objs.push({ t: 'block', ground: 1, x: c, y: -1, x0: c, x1: c + 1, y0: -20, y1: 0 });
  }
  const cols = new Map();
  for (const o of objs) {
    for (let c = Math.floor(o.x0); c <= Math.floor(o.x1 - 1e-9); c++) {
      if (!cols.has(c)) cols.set(c, []);
      cols.get(c).push(o);
    }
  }
  const finish = len - 20;
  return { objs, cols, len, finish, groundCols };
}

function newPlayer() {
  return { x: -6, y: 0, vy: 0, grounded: true, dead: false, won: false, hold: false, buf: 0, used: new Set(), t: 0, land: 0 };
}

function overlap(ax0, ay0, ax1, ay1, o) {
  return ax0 < o.x1 && ax1 > o.x0 && ay0 < o.y1 && ay1 > o.y0;
}

// one fixed tick; hold = is the button down now
function step(p, L, hold) {
  if (p.dead || p.won) return;
  const P = PHYS, S = P.S, dt = P.DT;
  if (hold && !p.hold) p.buf = P.BUF;
  p.hold = hold;
  p.t += dt;
  if (p.buf > 0) p.buf -= dt;
  const prevY = p.y;
  p.x += P.SPEED * dt;
  if (p.grounded && hold) { p.vy = P.JUMP; p.grounded = false; p.buf = 0; p.ev = 'jump'; }
  p.vy -= P.G * dt;
  if (p.vy < -40) p.vy = -40;
  p.y += p.vy * dt;
  const wasGrounded = p.grounded;
  p.grounded = false;
  const c0 = Math.floor(p.x) - 1, c1 = Math.floor(p.x + S) + 1;
  // solids first (land / crash)
  for (let c = c0; c <= c1; c++) {
    const list = L.cols.get(c); if (!list) continue;
    for (const o of list) {
      if (o.t !== 'block') continue;
      if (!overlap(p.x, p.y, p.x + S, p.y + S, o)) continue;
      if (prevY >= o.y1 - 0.12 && p.vy <= 0) { p.y = o.y1; p.vy = 0; p.grounded = true; }
      else { p.dead = true; return; }
    }
  }
  if (p.grounded && !wasGrounded) p.land = p.t;
  const m = 0.12; // forgiving hitbox for hazards
  for (let c = c0; c <= c1; c++) {
    const list = L.cols.get(c); if (!list) continue;
    for (const o of list) {
      if (o.t === 'spike') {
        if (overlap(p.x + m, p.y + m, p.x + S - m, p.y + S - m, o)) { p.dead = true; return; }
      } else if (o.t === 'pad') {
        if (!p.used.has(o) && overlap(p.x, p.y, p.x + S, p.y + S, o)) { p.used.add(o); p.vy = P.PAD; p.grounded = false; p.ev = 'pad'; }
      } else if (o.t === 'orb') {
        if (!p.used.has(o) && p.buf > 0 && !p.grounded && overlap(p.x, p.y, p.x + S, p.y + S, o)) {
          p.used.add(o); p.vy = P.ORB; p.buf = 0; p.ev = 'orb';
        }
      }
    }
  }
  if (p.y < -4) { p.dead = true; return; }
  if (p.x >= L.finish) p.won = true;
}
// LOGIC END
if (typeof module !== 'undefined') module.exports = { PHYS, SECTIONS, buildLevel, newPlayer, step };
