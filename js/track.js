// A track is a ribbon in space. Corners are drawn as a few points with a radius, then turned into evenly spaced frames:
// where the middle of the road is, which way it runs, which way is up and which way is right.
import * as T from 'three';
export const DS = 1.5;
// how quickly a car can turn at a speed. Real circuits have hairpins, so there the wheel gets more bite when slow
export const turnAt = (v, real) => 1 / (1 + v * .0058) * (real ? 1 + .85 * Math.max(0, Math.min(1, (42 - v) / 24)) : 1);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a, b) => Math.max(a, Math.min(b, x)), mod = (a, n) => ((a % n) + n) % n;

// a surveyed course comes as a line of close points instead of corners
const survey = (L, up) => L.map(q => ({ p: V(q[0], q[1] + up, q[2]), i: 0, y: 1 }));
function layout(pts) { // points -> dense list {p, up, w, open, spin, mark}
  const n = pts.length, o = [], C = pts.map(q => V(q[0], 0, q[1])), out = [];
  // a loop leaves the line a little to one side of where it came in
  const inP = C.map(c => c.clone()), exP = C.map(c => c.clone());
  pts.forEach((q, i) => { const k = q[4] || {}; if (!k.loop) return; const d = C[i].clone().sub(exP[(i + n - 1) % n]).setY(0).normalize(); exP[i] = C[i].clone().add(V(-d.z, 0, d.x).multiplyScalar(k.shift || 30)); k.dir = d; });
  for (let i = 0; i < n; i++) {
    const q = pts[i], k = q[4] || {}, a = exP[(i + n - 1) % n], b = inP[(i + 1) % n], c = C[i];
    if (k.loop) {
      const R = k.loop, d = k.dir, sh = exP[i].clone().sub(inP[i]), N = 72; for (let j = 0; j <= N; j++) { const u = j / N, th = u * Math.PI * 2, e = u - Math.sin(th) / (Math.PI * 2); const p = c.clone().addScaledVector(d, Math.sin(th) * R).addScaledVector(sh, e); p.y = q[2] + R - Math.cos(th) * R; o.push({ p, up: V(0, 1, 0).multiplyScalar(Math.cos(th)).addScaledVector(d, -Math.sin(th)), i, lp: 1, y: 1 }); } continue;
    }
    const u = a.clone().sub(c).normalize(), v = b.clone().sub(c).normalize(), ang = Math.acos(cl(u.dot(v), -1, 1)), turn = Math.PI - ang; let r = q[3] || 0, t = r / Math.tan(ang / 2);
    if (turn < .02 || !r) { o.push({ p: V(c.x, q[2], c.z), i, y: 1 }); continue; }
    const lim = Math.min(a.distanceTo(c), b.distanceTo(c)) * .5; if (t > lim) { t = lim; r = t * Math.tan(ang / 2); }
    const p0 = c.clone().addScaledVector(u, t), cen = c.clone().add(u.clone().add(v).normalize().multiplyScalar(r / Math.sin(ang / 2))), s = Math.sign(u.x * v.z - u.z * v.x), N = Math.max(4, Math.round(turn * r / 4)); const f = p0.clone().sub(cen);
    for (let j = 0; j <= N; j++) { const th = -s * turn * -1 * j / N, co = Math.cos(th), si = Math.sin(th); o.push({ p: V(cen.x + f.x * co + f.z * si, q[2], cen.z - f.x * si + f.z * co), i, y: 1 }); }
  }
  return o;
}
export class Track {
  constructor(def) {
    this.def = def; const real = this.real = !!def.real; if (real) { const a = def.line[0]; def.pts = [[a[0], a[2], a[1] + (def.lift || 0)]]; } const raw = real ? survey(def.line, def.lift || 0) : layout(def.pts), m = raw.length; let acc = [0]; for (let i = 0; i < m; i++) acc.push(acc[i] + raw[i].p.distanceTo(raw[(i + 1) % m].p)); const L0 = acc[m], N = this.N = Math.round(L0 / DS);
    let P = [], U = [], src = new Float32Array(N), lp = new Uint8Array(N), seg = new Int16Array(N); let k = 0;
    for (let i = 0; i < N; i++) { const s = i / N * L0; while (acc[k + 1] < s) k++; const a = raw[k], b = raw[(k + 1) % m], u = (s - acc[k]) / Math.max(1e-6, acc[k + 1] - acc[k]); P.push(a.p.clone().lerp(b.p, u)); U.push((a.up || V(0, 1, 0)).clone().lerp(b.up || V(0, 1, 0), u).normalize()); lp[i] = a.lp && b.lp ? 1 : 0; seg[i] = a.i; }
    const smooth = (A, sg, f) => { const r = Math.ceil(sg * 2.5), W = []; let t = 0; for (let j = -r; j <= r; j++) { W.push(Math.exp(-j * j / (2 * sg * sg))); t += W[j + r]; } return A.map((_, i) => { const o = V(); for (let j = -r; j <= r; j++) o.addScaledVector(A[mod(i + j, N)], W[j + r] / t); return f ? f(o, A[i], i) : o; }); };
    // heights ease more slowly than corners do, but not inside a loop
    const nearLp = i => { for (let j = -34; j <= 34; j += 2) if (lp[mod(i + j, N)]) return 1; return 0; }; const Ys = smooth(P, 22).map(v => v.y), nl = P.map((_, i) => nearLp(i)); let bl = Float32Array.from(nl); for (let q = 0; q < 24; q++) bl = bl.map((v, i) => (bl[mod(i - 1, N)] + v * 2 + bl[mod(i + 1, N)]) / 4); P.forEach((p, i) => { p.y += (Ys[i] - p.y) * (1 - Math.min(1, nl[i] ? 1 : bl[i] * 2)); });
    P = smooth(P, real ? 1.8 : 5); U = smooth(U, real ? 2 : 5, v => v.normalize());
    const at = (i, f) => { const q = def.pts[i][4] || {}; return q[f]; }; this.surf = new Uint8Array(N).fill(1); this.w = new Float32Array(N); this.rail = [new Uint8Array(N).fill(1), new Uint8Array(N).fill(1)]; this.pads = []; this.boxes = []; this.jumps = [];
    // where each drawn point ended up
    const mark = def.pts.map((q, i) => { let b = 0, bd = 1e9; const c = V(q[0], q[2], q[1]); for (let j = 0; j < N; j++) { const d = P[j].distanceTo(c); if (d < bd) { bd = d; b = j; } } return b; }); this.mark = mark;
    // jumps: a ramp, a hole, and the road carrying on a little lower
    def.pts.forEach((q, i) => { const J = q[4]?.jump; if (!J) return; const g = Math.round(J / DS), R = Math.round(40 / DS), H = q[4].lift || 2.9, c = mark[i], e = Math.round(46 / DS); for (let j = -R; j < g + e; j++) { const t = mod(c + j, N); let y; if (j <= 0) { const u = (j + R) / R; y = H * u * u; } else y = H * (1 - Math.min(1, j / (g + e))) ** 1.5; P[t].y += y; if (j > 0 && j < g) this.surf[t] = 0; } this.jumps.push([c, g]); });
    this.P = P; const T_ = this.T = P.map((_, i) => P[(i + 1) % N].clone().sub(P[mod(i - 1, N)]).normalize());
    // banking follows the corner; a spin rolls the road right over between two points
    const kg = new Float32Array(N); this.R = []; this.U = []; for (let i = 0; i < N; i++) { const u = U[i].clone(); u.addScaledVector(T_[i], -u.dot(T_[i])).normalize(); U[i] = u; const d = T_[(i + 1) % N].clone().sub(T_[mod(i - 1, N)]).multiplyScalar(1 / (2 * DS)); kg[i] = d.dot(T_[i].clone().cross(u)); }
    let bk = Float32Array.from(kg, (v, i) => lp[i] ? 0 : v); for (let q = 0; q < 90; q++) bk = bk.map((v, i) => (bk[mod(i - 1, N)] + v * 2 + bk[mod(i + 1, N)]) / 4); const mb = real ? .012 * def.bank : .62, roll = Float32Array.from(bk, v => cl(v * (def.bank ?? 34), -mb, mb));
    def.pts.forEach((q, i) => { const s = q[4]?.spin; if (!s) return; const a = mark[i], b = mark[(i + 1) % mark.length], len = mod(b - a, N); for (let j = 0; j < len; j++) { const u = cl((j / len - .12) / .76, 0, 1); roll[(a + j) % N] += s * Math.PI * 2 * (u * u * (3 - 2 * u)); } });
    for (let i = 0; i < N; i++) { const u = U[i].applyAxisAngle(T_[i], roll[i]); this.U.push(u); this.R.push(T_[i].clone().cross(u).normalize()); }
    this.len = N * DS; let W = def.w || 20; const ws = new Float32Array(N).fill(W); def.pts.forEach((q, i) => { const w = q[4]?.w; if (w) for (let j = 0, l = mod(mark[(i + 1) % mark.length] - mark[i], N); j < l; j++) ws[(mark[i] + j) % N] = w; const op = !def.safe && q[4]?.open; if (op) for (let j = 0, l = mod(mark[(i + 1) % mark.length] - mark[i], N); j < l; j++) { const t = (mark[i] + j) % N; if (op !== 'r') this.rail[0][t] = 0; if (op !== 'l') this.rail[1][t] = 0; } });
    let w2 = ws; for (let q = 0; q < 120; q++) w2 = w2.map((v, i) => (w2[mod(i - 1, N)] + v * 2 + w2[mod(i + 1, N)]) / 4); this.w = w2; this.lp = lp;
    this.kg = new Float32Array(N); this.kn = new Float32Array(N); for (let i = 0; i < N; i++) { const d = T_[(i + 1) % N].clone().sub(T_[mod(i - 1, N)]).multiplyScalar(1 / (2 * DS)); this.kg[i] = d.dot(this.R[i]); this.kn[i] = d.dot(this.U[i]); }
    for (const [c, g] of this.jumps) for (let j = -2; j < g + 2; j++) { const t = mod(c + j, N); this.rail[0][t] = this.rail[1][t] = 0; }
    this.start = mod(Math.round((def.start || 0) / DS) + mark[0], N); // slide everything so that the line is at zero
    const sl = A => { const s = this.start, B = A.slice(); for (let i = 0; i < N; i++) B[i] = A[(i + s) % N]; return B; }; for (const f of ['P', 'T', 'U', 'R', 'surf', 'w', 'lp', 'kg', 'kn']) this[f] = sl(this[f]); this.rail = this.rail.map(sl); this.jumps = this.jumps.map(([c, g]) => [mod(c - this.start, N), g]); this.mark = mark.map(c => mod(c - this.start, N));
    // islands in the middle of the road, and things that move across it. fork: { at, L, c, hw } and mov: [[metres from here, middle, how far, seconds, start]]
    this.isl = []; this.mov = []; def.pts.forEach((q, i) => { const k = q[4] || {}; if (k.fork && !real) { const a = mod(this.mark[i] + Math.round((k.fork.at || 0) / DS), N), n = Math.round((k.fork.L || 140) / DS); let q = 0; for (let j = 0; j < n; j++) q += this.kg[(a + j) % N] / n; const c = k.fork.c ?? 4; this.isl.push({ a, n, c: Math.abs(q) > .0015 ? Math.abs(c) * Math.sign(q) : c, hw: k.fork.hw || 3 }); } /* the narrow side is on the inside of the bend, where the way round is shorter */ for (const [o, c, amp, per, ph] of k.mov || []) this.mov.push({ i: mod(this.mark[i] + Math.round(o / DS), N), c, amp, per, ph }); });
    this.line(); this.furnish(); this.box = new T.Box3().setFromPoints(this.P);
  }
  // the main way past an island is the wider one
  lane(i, lim) { for (const q of this.isl || []) { const j = mod(i - q.a + 14, this.N); if (j < q.n + 24) { return q.c > 0 ? [-lim, Math.min(lim, q.c - q.hw - 2.2)] : [Math.max(-lim, q.c + q.hw + 2.2), lim]; } } return [-lim, lim]; }
  // the island beside sample i, if there is one: how far in, and which
  isle(i) { for (const q of this.isl) { const j = mod(i - q.a, this.N); if (j <= q.n) return [q, j]; } return null; }
  // racing line: pull a string tight between the edges, then work out how fast each metre can be taken
  line() { const N = this.N, d = this.rl = new Float32Array(N), st = this.real ? 4 : 6, M = Math.floor(N / st); let e = new Float32Array(M); for (let it = 0; it < (this.real ? 1500 : 900); it++) for (let j = 0; j < M; j++) { const i = j * st, h = st * DS, a = e[mod(j - 1, M)], b = e[(j + 1) % M], lim = this.w[i] / 2 - 3.2, [lo, hi] = this.lane(i, lim); const want = (a + b) / 2 + this.kg[i] * h * h / 2 * .85; e[j] += (cl(want, lo, hi) - e[j]) * .9; } for (let i = 0; i < N; i++) { const u = i / st, a = Math.floor(u) % M, f = u - Math.floor(u); d[i] = e[a] + (e[(a + 1) % M] - e[a]) * f; }
    this.vmax = new Float32Array(N); for (let i = 0; i < N; i++) { const a = d[mod(i - 6, N)], b = d[(i + 6) % N], k = Math.abs(this.kg[i] - (a + b - 2 * d[i]) / (36 * DS * DS)); this.vmax[i] = Math.sqrt((this.real ? 73 : 68) / Math.max(k, .0011)); if (this.real) { let v = Math.min(95, this.vmax[i]); while (v > 9 && turnAt(v, 1) * 1.72 * .92 < v * k) v -= .5; this.vmax[i] = v; } } for (let q = 0; q < 2; q++) for (let i = N - 1; i >= 0; i--) this.vmax[i] = Math.min(this.vmax[i], Math.sqrt(this.vmax[(i + 1) % N] ** 2 + 2 * (this.real ? 37 : 34) * DS)); }
  furnish() { // boost pads, pick-ups, arrow boards
    const N = this.N, D = this.def, clear = (i, r) => { for (let j = -r; j <= r; j++) if (!this.surf[mod(i + j, N)] || this.isl.some(q => mod(i + j - q.a, N) <= q.n) || this.mov.some(q => Math.abs(q.i - mod(i + j, N)) < 6)) return false; return true; };
    // the quick side of an island ends in a boost
    for (const q of this.isl) { const i = mod(q.a + Math.round(q.n * .82), N), hw = this.w[i] / 2, s = Math.sign(q.c) || 1; this.pads.push([i, s * (hw + Math.abs(q.c) + q.hw * .8) / 2]); }
    for (const [c] of this.jumps) { this.pads.push([mod(c - 52, N), -this.w[c] * .22], [mod(c - 52, N), this.w[c] * .22], [mod(c - 52, N), 0]); }
    D.pts.forEach((q, i) => { if (q[4]?.loop) { const c = mod(this.mark[i] - 46, N); this.pads.push([c, -4], [c, 4]); } for (const [o, x] of q[4]?.pad || []) this.pads.push([mod(this.mark[i] + Math.round(o / DS), N), x]); });
    // a pad on the way out of every other fast bend
    let last = -400; for (let i = 60; i < N - 40; i++) { if (i - last < 230 || !clear(i, 30) || this.lp[i]) continue; const a = Math.abs(this.kg[mod(i - 24, N)]), b = Math.abs(this.kg[i]); if (a > .006 && b < .0015) { const x = this.rl[(i + 6) % N] * .8; this.pads.push([(i + 6) % N, x]); last = i; } }
    const n = Math.max(3, Math.round(this.len / 950)); for (let q = 0; q < n; q++) { let i = Math.round((q + .55) / n * N); for (let t = 0; t < 160 && (!clear(i % N, 24) || Math.abs(this.kg[i % N]) > .003 || this.lp[i % N] || !clear(i % N, 8) || this.pads.some(p => Math.abs(p[0] - i % N) < 26)); t++) i += 2; const w = this.w[i % N], m = w > 21 ? 5 : 4; for (let j = 0; j < m; j++) this.boxes.push([i % N, (j - (m - 1) / 2) * (w - 6) / (m - 1)]); }
    this.boards = []; let run = 0; for (let i = 0; i < N; i++) { const k = this.kg[i]; if (Math.abs(k) > .0085 && this.surf[i] && !this.lp[i]) { if (++run % 9 === 3) this.boards.push([i, -Math.sign(k)]); } else run = 0; } }
  idx(s) { return mod(Math.floor(s / DS), this.N); }
  // frame at distance s, written into f = {P, T, U, R, i}
  at(s, f) { s = mod(s, this.len); const u = s / DS, i = Math.floor(u) % this.N, j = (i + 1) % this.N, k = u - Math.floor(u); f.P.lerpVectors(this.P[i], this.P[j], k); f.T.lerpVectors(this.T[i], this.T[j], k).normalize(); f.U.lerpVectors(this.U[i], this.U[j], k).normalize(); f.R.crossVectors(f.T, f.U).normalize(); f.U.crossVectors(f.R, f.T); f.i = i; f.w = this.w[i] + (this.w[j] - this.w[i]) * k; return f; }
  static frame() { return { P: V(), T: V(), U: V(), R: V(), i: 0, w: 20 }; }
  // long strips of road, cut into pieces so that what is behind you is not drawn. prof: [[side, d, h, u], ...] from the edge or the middle
  strip(prof, ok, step = 1, len = 36) { const N = this.N, G = []; let q = V(), n = V(); for (let a = 0; a < N; a += len) { const pos = [], nor = [], uv = [], ix = [], wd = []; const rows = []; for (let i = a; i <= a + len; i += step) rows.push(i); const m = prof.length; rows.forEach((i0, r) => { const i = mod(i0, N), hw = this.w[i] / 2; prof.forEach((p, c) => { const d = p[0] * hw + p[1]; q.copy(this.P[i]).addScaledVector(this.R[i], d).addScaledVector(this.U[i], p[2]); pos.push(q.x, q.y, q.z); const N_ = p[4] || [0, 1]; n.set(0, 0, 0).addScaledVector(this.R[i], N_[0]).addScaledVector(this.U[i], N_[1]); nor.push(n.x, n.y, n.z); uv.push(p[3] ?? d, i0 * DS); wd.push(hw); }); if (r && ok(i) && ok(mod(rows[r - 1], N))) for (let c = 0; c < m - 1; c++) { if (prof[c][5]) continue; const x = (r - 1) * m + c, y = r * m + c; ix.push(x, x + 1, y, x + 1, y + 1, y); } }); if (!ix.length) continue; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('hw', new T.Float32BufferAttribute(wd, 1)); g.setIndex(ix); g.computeBoundingSphere(); g.computeBoundingBox(); G.push(g); } return G; }
  // a coarse map of how far away the road is and how low it runs there, for shaping the ground
  field(c = 20, pad = 700) { const b = this.box, x0 = b.min.x - pad, z0 = b.min.z - pad, nx = Math.ceil((b.max.x - b.min.x + 2 * pad) / c) + 1, nz = Math.ceil((b.max.z - b.min.z + 2 * pad) / c) + 1, D = new Float32Array(nx * nz), Y = new Float32Array(nx * nz), Q = []; for (let i = 0; i < this.N; i += 8) if (this.surf[i]) Q.push(this.P[i]); for (let a = 0; a < nz; a++) for (let e = 0; e < nx; e++) { const x = x0 + e * c, z = z0 + a * c; let d = 1e9, y = 1e9; for (const p of Q) { const r = (p.x - x) ** 2 + (p.z - z) ** 2; if (r < d) d = r; } const lim = (Math.sqrt(d) + 40) ** 2; for (const p of Q) if ((p.x - x) ** 2 + (p.z - z) ** 2 < lim && p.y < y) y = p.y; D[a * nx + e] = Math.sqrt(d); Y[a * nx + e] = y; }
    return (x, z) => { const u = cl((x - x0) / c, 0, nx - 1.001), v = cl((z - z0) / c, 0, nz - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, q = j * nx + i, L = A => (A[q] * (1 - f) + A[q + 1] * f) * (1 - g) + (A[q + nx] * (1 - f) + A[q + nx + 1] * f) * g; return [L(D), L(Y)]; }; }
  // distance from a point on the map to the road, for keeping buildings off it
  hash() { if (this.hs) return this.hs; const m = new Map(); this.P.forEach((p, i) => { if (i % 4) return; const k = Math.floor(p.x / 60) + ',' + Math.floor(p.z / 60); (m.get(k) || m.set(k, []).get(k)).push(i); }); return this.hs = m; }
  near(x, z, r) { const m = this.hash(), a = Math.floor(x / 60), b = Math.floor(z / 60), q = Math.ceil(r / 60); let d = 1e9, y = 0; for (let i = -q; i <= q; i++) for (let j = -q; j <= q; j++) for (const k of m.get((a + i) + ',' + (b + j)) || []) { const e = Math.hypot(this.P[k].x - x, this.P[k].z - z) - this.w[k] / 2; if (e < d) { d = e; y = this.P[k].y; } } return [d, y]; }
}
