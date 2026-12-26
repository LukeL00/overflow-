// Driving help. It does nothing until you are about to run off the side, then turns the wheel just enough to miss it.
import { turnAt, DS } from './track.js';
import { islHalf } from './hazards.js';
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
// k: 0 off, 1 normal, 2 strong. Changes the hands' wishes in place
export function guide(c, I, k) {
  if (!k || c.air || c.out > 0 || c.tum > 0 || c.spinT > 0 || c.pit > 0 || c.v < 9) return; const t = c.track, v = c.v, C = c.C; if (k > 1 && !c.drift) follow(c, I); const T = k > 1 ? .85 : .65, rim = k > 1 ? 2.3 : 1.7;
  // how the road bends and how wide it is over the next moment
  let kg = 0, hw = 99; for (let j = 0; j < 5; j++) { const i = t.idx(c.s + v * T * j / 4); kg += t.kg[i] / 5; hw = Math.min(hw, t.w[i] / 2); } let lo = -hw + rim, hi = hw - rim; if (t.isl?.length) for (const f of [.3, .8]) { const J = t.isle(t.idx(c.s + v * T * f)); if (!J) continue; const h = islHalf(...J) + rim, m = J[0].c; if (h < rim + .3) continue; if (c.d >= m) lo = Math.max(lo, m + h); else hi = Math.min(hi, m - h); } if (lo > hi) return;
  const wm = C.turn * turnAt(v, t.real), was = I.s, w0 = c.drift ? wm * (c.drift * .92 + was * .72) * 1.12 : was * wm, at = c.d + v * Math.sin(c.ph) * T + .5 * v * (w0 - kg * v) * T * T, g = at > hi ? 1 : at < lo ? -1 : 0; if (!g) return;
  const w = ((g > 0 ? hi : lo) - c.d - v * Math.sin(c.ph) * T) / (.5 * v * T * T) + kg * v, need = c.drift ? (w / (wm * 1.12) - c.drift * .92) / .72 : w / wm, s = cl(need, -1, 1), K = k > 1 ? 1 : .85; I.s = was + (s - was) * K;
  // the wheel alone will not do it: ease off, and brake if it is tight
  const over = Math.abs(need) - 1; if (over > .1 && need * g < 0) { I.t = Math.min(I.t, cl(1 - over * 2.2, 0, 1)); if (over > .35) I.b = Math.max(I.b, cl(over * .9, 0, 1)); if (c.drift && over > .5) I.h = 0; } }
// strong help, the way phones have it: the car follows the bend by itself and the thumb only moves it left or right
function follow(c, I) { const t = c.track, v = c.v, wm = c.C.turn * turnAt(v, t.real), a = Math.abs(I.s), ff = t.kg[t.idx(c.s + v * .13)] * v, lean = I.s * .16; I.s = cl((ff + cl(lean - c.ph, -.5, .5) * (a > .9 ? 2.6 : 3.6)) / wm + I.s * .25, -1, 1);
  const q = t.vmax[t.idx(c.s + v * .3)] * (t.real ? .94 : 1.12); if (v > q + 1 && c.boost <= 0 || v > q + 14) { I.t = 0; I.b = Math.max(I.b, cl((v - q) / 5, .2, 1)); } }
