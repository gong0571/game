const { PHYS, SECTIONS, buildLevel, newPlayer, step } = require('../src/logic.js');
const L = buildLevel(SECTIONS);
const K = +(process.argv[2] || 4); // ticks per decision (240Hz ticks)
const clone = p => ({ ...p, used: new Set(p.used) });
const seen = new Set();
let best = -99, bestPath = null;
function key(p, i) { return [i, Math.round(p.y * 200), Math.round(p.vy * 20), p.grounded, p.hold, p.buf > 0 ? Math.ceil(p.buf / (PHYS.DT * K)) : 0, p.used.size].join(','); }
const stack = [{ p: newPlayer(), i: 0, path: [] }];
let found = null, n = 0;
while (stack.length) {
  const { p, i, path } = stack.pop();
  if (++n > 3e6) break;
  for (const h of [false, true]) {
    const q = clone(p);
    for (let k = 0; k < K; k++) step(q, L, h);
    if (q.x > best) { best = q.x; bestPath = path; }
    if (q.won) { found = path.concat([h]); break; }
    if (q.dead) continue;
    const kk = key(q, i + 1);
    if (seen.has(kk)) continue;
    seen.add(kk);
    stack.push({ p: q, i: i + 1, path: path.concat([h]) });
  }
  if (found) break;
}
console.log('len', L.len, 'finish', L.finish, 'K', K, 'decision ms', (K * PHYS.DT * 1000).toFixed(1));
console.log(found ? 'SOLVED' : 'FAILED furthest x=' + best.toFixed(2), 'nodes', n);
if (!found) {
  // where in sections
  let off = 0; for (const [i, s] of SECTIONS.entries()) { const w = Math.max(...s.map(r => r.length)); if (best < off + w) { console.log('section', i + 1, 'col', (best - off).toFixed(1)); break; } off += w; }
}
console.log('duration s', (L.finish + 6) / PHYS.SPEED);
