// 間隔反復(SM-2を単純化したもの)。旧バージョンの box/wrong/due とも互換。
import { clamp, dayStart, DAY, ivLabel } from './util.js';
const MIN = 6e4;
export const LV = [
  { id: 0, name: '未学習', short: '新', color: 'var(--mut)' },
  { id: 1, name: '学習中', short: '学', color: 'var(--warn)' },
  { id: 2, name: '復習中', short: '復', color: 'var(--ac)' },
  { id: 3, name: '習得', short: '済', color: 'var(--ok)' },
];
export const levelOf = r => !r ? 0 : (r.iv >= 21 && r.rp >= 3) ? 3 : r.iv >= 6 ? 2 : 1;
const boxOf = r => r.iv <= 0 ? 0 : r.iv < 2 ? 1 : r.iv < 5 ? 2 : r.iv < 10 ? 3 : r.iv < 21 ? 4 : 5;
// grade: 0=もう一度 1=難しい 2=良い 3=簡単
export function nextIv(r, grade) {
  const rp = r ? r.rp : 0, iv = r ? r.iv : 0, ef = r && r.ef ? r.ef : 2.5;
  if (grade === 0) return 0;
  if (rp === 0) return grade === 3 ? 3 : 1;
  if (rp === 1) return grade === 1 ? 2 : grade === 2 ? 3 : 6;
  return Math.max(Math.round(iv * (grade === 1 ? 1.2 : grade === 2 ? ef : ef * 1.3)), Math.ceil(iv) + 1);
}
export function schedule(rec, grade, now = Date.now()) {
  const r = rec ? { ...rec } : { box: 0, wrong: 0, iv: 0, ef: 2.5, rp: 0, t: 0, c: 0, fs: now };
  if (r.ef == null) r.ef = 2.5; if (r.iv == null) r.iv = 0; if (r.rp == null) r.rp = r.box || 0;
  r.t = (r.t || 0) + 1; r.ls = now;
  if (grade === 0) {
    r.wrong = (r.wrong || 0) + 1; r.lw = now; r.lr = 0; r.rp = 0; r.iv = 0;
    r.ef = Math.max(1.3, r.ef - .2); r.due = now + 10 * MIN;
  } else {
    r.c = (r.c || 0) + 1; r.lr = 1;
    const iv = nextIv(r, grade);
    r.ef = clamp(r.ef + (grade === 1 ? -.15 : grade === 3 ? .15 : 0), 1.3, 3);
    r.iv = iv; r.rp++; r.due = dayStart(now) + iv * DAY;
  }
  r.box = boxOf(r);
  return r;
}
export const preview = (rec, now = Date.now()) => [0, 1, 2, 3].map(g => ivLabel(nextIv(rec, g)));
export const isDue = (r, now = Date.now()) => !!r && r.due <= now;
// 「苦手」: 間違えたことがあり、まだ安定して正解できていない
export const isWeak = r => !!r && (r.wrong || 0) > 0 && (r.rp || 0) < 3;
export const accuracy = r => r && r.t ? Math.round((r.c || 0) / r.t * 100) : null;
