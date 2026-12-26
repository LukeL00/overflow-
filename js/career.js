// Money, cars bought, upgrades, medals, the ladder of career events, and one challenge a day.
export const PRICE = { comet: 0, lumen: 2500, vector: 4000, halcyon: 5500 };
export const UP = { e: ['Engine', 'More speed and pull'], g: ['Tyres', 'More grip in bends'], b: ['Brakes', 'Stops sooner'], x: ['Booster', 'Boosts last longer'] }, UPC = [600, 1500, 3200];
export const GOAL = { race: 'Finish in the top three', gp: 'Finish in the top three', ko: 'Be one of the last three', battle: 'Be one of the last three', drift: 'Beat the bronze score', chase: 'Get away from the police', time: 'Beat the bronze time' };
const E = (m, t, look, laps, o = {}) => ({ m, t, look, laps, ...o });
export const TIERS = [
  { n: 'Street', lv: 0, pay: 700, L: [E('race', 'grid', 0, 2), E('drift', 'coast', 0, 1), E('race', 'aurora', 0, 2), E('time', 'deep', 0, 2), E('chase', 'rain', 0, 2)] },
  { n: 'Club', lv: 0, pay: 1200, L: [E('ko', 'cloud', 0, 5), E('race', 'ice', 0, 2), E('battle', 'arcade', 0, 1), E('race', 'silverstone', 'coast', 1, { f1: 1 }), E('drift', 'volcano', 0, 2)] },
  { n: 'National', lv: 1, pay: 2000, L: [E('race', 'station', 0, 3), E('chase', 'grid', 0, 2, { tod: 1 }), E('race', 'monza', 'cloud', 2, { f1: 1, wx: 3 }), E('ko', 'volcano', 0, 5), E('time', 'arcade', 0, 2)] },
  { n: 'World', lv: 1, pay: 3000, L: [E('race', 'spa', 'ice', 2, { f1: 1, wx: 3 }), E('battle', 'volcano', 0, 1), E('gp', 'monaco', 'rain', 3, { f1: 1 }), E('drift', 'rain', 0, 2), E('race', 'coast', 0, 3, { tod: 1 })] },
  { n: 'Legend', lv: 2, pay: 4500, L: [E('gp', 'suzuka', 'coast', 3, { f1: 1, wx: 3, tod: 1 }), E('ko', 'station', 0, 5), E('chase', 'vegas', 'rain', 2, { f1: 1 }), E('battle', 'station', 0, 1), E('gp', 'silverstone', 'cloud', 5, { f1: 1, wx: 3 })] },
];
export class Purse {
  constructor(store) { this.s = store; const d = store.get('purse', {}) || {}; this.d = { money: 0, own: ['comet'], up: {}, medal: {}, ev: {}, day: null, streak: 0, ...d }; }
  keep() { this.s.set('purse', this.d); }
  pay(n) { this.d.money += Math.round(n); this.keep(); }
  lv(car, k) { return this.d.up[car]?.[k] || 0; }
  buy(car) { const p = PRICE[car]; if (this.d.own.includes(car) || this.d.money < p) return false; this.d.money -= p; this.d.own.push(car); this.keep(); return true; }
  tune(car, k) { const l = this.lv(car, k), p = UPC[l]; if (p === undefined || this.d.money < p) return false; this.d.money -= p; (this.d.up[car] ||= {})[k] = l + 1; this.keep(); return true; }
  // the car as it drives with its upgrades
  spec(car, C) { const l = k => this.lv(car, k); return { ...C, top: C.top * (1 + .012 * l('e')), acc: C.acc * (1 + .05 * l('e')), grip: C.grip * (1 + .035 * l('g')), turn: C.turn * (1 + .018 * l('g')), brk: (C.brk || 1) * (1 + .08 * l('b')), bst: 1 + .14 * l('x') }; }
  medal(key, m) { if (m > (this.d.medal[key] || 0)) { this.d.medal[key] = m; this.keep(); return true; } return false; }
  open(i) { if (!i) return true; return TIERS[i - 1].L.filter((_, k) => this.d.ev[(i - 1) + '.' + k]).length >= 3; }
  today() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
}
// the same challenge for everybody on the same day
export function daily(day, tracks, circuits, real = []) { let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const r = () => { h = Math.imul(h ^ h >>> 15, 2246822507) ^ Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }, one = L => L[Math.floor(r() * L.length)]; const m = one(['race', 'race', 'ko', 'drift', 'chase', 'battle', 'time']), f1 = m !== 'battle' && r() < .4, looks = ['grid', 'rain', 'coast', 'cloud', 'volcano', 'ice', 'arcade', 'station']; return { m, t: one(f1 ? circuits : tracks), f1: f1 ? 1 : 0, look: one(looks), laps: m === 'ko' ? 5 : m === 'battle' ? 1 : 2, wx: one([0, 0, 2, 3]), tod: one([0, 1, 2]), car: f1 && real.length ? one(real) : one(['vector', 'halcyon', 'lumen', 'comet']) }; }
export const arena = theme => ({ id: 'arena-' + theme, n: 'The Arena', d: 'A small ring with pick-ups everywhere.', w: 38, bank: 14, theme, start: 60, arena: 1, pts: [[0, -170, 24, 130], [0, 170, 24, 130, { fork: { at: -190, L: 90, c: 0.01, hw: 4 } }], [-330, 170, 24, 130], [-330, -170, 24, 130, { fork: { at: -190, L: 90, c: 0.01, hw: 4 } }]] });
