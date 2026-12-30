// 保存層: localStorage を名前空間つきで扱い、旧バージョンのデータを移行する
export const VERSION = '2.2.5';
const NS = 'vh2:';
const cache = new Map(), bus = {};
export const on = (e, f) => (bus[e] ||= []).push(f);
export const emit = (e, ...a) => (bus[e] || []).forEach(f => { try { f(...a); } catch (err) { console.error(err); } });
let lastErr = 0;
const rawGet = k => { try { return localStorage.getItem(NS + k); } catch (e) { return null; } };
export function load(k, def) {
  if (cache.has(k)) return cache.get(k);
  let v = def; const s = rawGet(k);
  if (s !== null) { try { v = JSON.parse(s); } catch (e) { /* 壊れたデータは既定値 */ } }
  cache.set(k, v); return v;
}
export function save(k, v) {
  cache.set(k, v);
  try { localStorage.setItem(NS + k, JSON.stringify(v)); emit('saved', k); return true; }
  catch (e) { if (Date.now() - lastErr > 5000) { lastErr = Date.now(); emit('storage-error', e); } return false; }
}
export function allKeys() { const r = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(NS)) r.push(k.slice(NS.length)); } } catch (e) { /* 無視 */ } return r; }

// ---- 設定 ----
export const DEF = {
  theme: 'auto', accent: 'blue', fs: 1, deck: 'eng',
  sfx: .5, tts: 1, rate: .9, voice: '', accentEn: 'us', autoSpeak: true, confirm: false,
  autoNext: true, nextDelay: 1, dir: 'mix', len: 10, newPerDay: 10, goal: 30,
  retry: true, typing: true, listening: true, haptic: true, order: 'no', exam: 20, hints: true, flashSide: 'front', ckDay: 6,
};
export const cfg = { ...DEF, ...load('cfg', {}) };
export function set(k, v) { cfg[k] = v; save('cfg', { ...cfg }); emit('cfg', k, v); }

// ---- 永続Set ----
const sets = new Map();
export class PSet {
  constructor(k) { this.k = k; this.s = new Set(load(k, [])); }
  has(x) { return this.s.has(x); }
  add(x) { this.s.add(x); this.save(); }
  delete(x) { this.s.delete(x); this.save(); }
  toggle(x) { this.has(x) ? this.delete(x) : this.add(x); return this.has(x); }
  clear() { this.s.clear(); this.save(); }
  replace(a) { this.s = new Set(a); this.save(); }
  get size() { return this.s.size; }
  save() { save(this.k, [...this.s]); }
  [Symbol.iterator]() { return this.s[Symbol.iterator](); }
}
export function pset(k) { if (!sets.has(k)) sets.set(k, new PSet(k)); return sets.get(k); }
export const favs = d => pset(d + ':fav');
export const sels = d => pset(d + ':sel');
export const igns = d => pset(d + ':ign');
export const srsMap = d => load(d + ':p', {});
export const saveSrs = d => save(d + ':p', srsMap(d));
export const notes = d => load(d + ':note', {});
export const saveNotes = d => save(d + ':note', notes(d));
export const DEF_SCOPE = { secs: [], rf: '', rt: '', fav: false, useSel: false, weak: false };
export const scopeOf = d => ({ ...DEF_SCOPE, ...load(d + ':scope', {}) });
export const setScope = (d, s) => save(d + ':scope', s);

// ---- 旧データの移行(旧キーは消さずに残す) ----
const legacy = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const parse = s => { try { return JSON.parse(s); } catch (e) { return null; } };
export function upgradeRec(r) {
  if (!r || typeof r !== 'object') return null;
  const DAYS = [0, 1, 3, 7, 14, 30]; const box = Math.min(5, Math.max(0, r.box | 0));
  if (r.iv != null) return r;
  return { box, wrong: r.wrong | 0, due: r.due || 0, iv: DAYS[box], ef: 2.5, rp: box, t: box + (r.wrong | 0), c: box, fs: r.due || Date.now(), ls: r.due ? r.due - DAYS[box] * 864e5 : 0 };
}
export function migrate() {
  if (load('migrated', 0)) return;
  const patch = {};
  let s = legacy('vocab-progress-v1');
  if (s) { const o = parse(s); if (o) { const m = srsMap('eng'); for (const k in o) if (!m[k]) { const u = upgradeRec(o[k]); if (u) m[k] = u; } saveSrs('eng'); } }
  s = legacy('vocab-fav'); if (s) { const a = parse(s); if (Array.isArray(a)) favs('eng').replace([...favs('eng'), ...a]); }
  s = legacy('vocab-sel'); if (s) { const a = parse(s); if (Array.isArray(a) && a.length) { sels('eng').replace(a); const sc = scopeOf('eng'); sc.useSel = true; setScope('eng', sc); } }
  s = legacy('vocab-vol'); if (s !== null) patch.sfx = +s;
  s = legacy('vocab-tv'); if (s !== null) patch.tts = +s;
  s = legacy('vocab-conf'); if (s !== null) patch.confirm = s === '1';
  s = legacy('vocab-dir'); if (s) patch.dir = s;
  // 古文
  s = legacy('kobun-p'); if (s) { const o = parse(s); if (o) { const m = srsMap('kobun'); for (const k in o) if (!m[k]) { const u = upgradeRec(o[k]); if (u) m[k] = u; } saveSrs('kobun'); } }
  s = legacy('kobun-fav'); if (s) { const a = parse(s); if (Array.isArray(a)) favs('kobun').replace([...favs('kobun'), ...a]); }
  const kv = legacy('kobun-vol'); if (kv !== null && legacy('vocab-vol') === null) { const v = parse(kv); if (typeof v === 'number') patch.sfx = v; }
  const kc = legacy('kobun-conf'); if (kc !== null && legacy('vocab-conf') === null) patch.confirm = parse(kc) === true;
  const kd = legacy('kobun-dir'); if (kd && !patch.dir) { const v = parse(kd); if (v) patch.dir = v; }
  const rf = parse(legacy('kobun-rf')), rt = parse(legacy('kobun-rt')), fo = parse(legacy('kobun-fonly'));
  if (rf || rt || fo) setScope('kobun', { ...scopeOf('kobun'), rf: rf === null ? '' : String(rf), rt: rt === null ? '' : String(rt), fav: !!fo });
  s = legacy('hub-last'); if (s === 'eng' || s === 'kobun') patch.deck = s;
  for (const k in patch) cfg[k] = patch[k];
  if (Object.keys(patch).length) save('cfg', { ...cfg });
  save('migrated', Date.now());
}

// ---- バックアップ ----
export function exportAll() {
  const keys = {}; for (const k of allKeys()) if (k !== 'snap') keys[k] = load(k, null);
  return { app: 'vocab-hub', schema: 2, version: VERSION, exported: new Date().toISOString(), keys };
}
const mergeRec = (a, b) => !a ? b : !b ? a : ((b.ls || 0) > (a.ls || 0) || ((b.ls || 0) === (a.ls || 0) && (b.t || 0) > (a.t || 0)) ? b : a);
export function snapshot() { try { localStorage.setItem(NS + 'snap', JSON.stringify(exportAll())); } catch (e) { /* 容量不足なら諦める */ } }
export function hasSnapshot() { return rawGet('snap') !== null; }
export function importAll(obj, mode = 'merge', o = {}) {
  if (!obj || obj.app !== 'vocab-hub' || !obj.keys) throw new Error('このアプリのバックアップではありません');
  if (!o.noSnap) snapshot();
  const K = obj.keys;
  for (const k in K) {
    const v = K[k]; if (v === null || v === undefined) continue;
    if (mode === 'replace') { save(k, v); sets.delete(k); continue; }
    const cur = load(k, null);
    if (k === 'cfg') continue;
    if (/:p$/.test(k)) { const m = cur || {}; for (const id in v) { const u = upgradeRec(v[id]); m[id] = mergeRec(m[id], u); } save(k, m); }
    else if (/:(fav|sel|ign)$/.test(k)) { save(k, [...new Set([...(cur || []), ...v])]); sets.delete(k); }
    else if (/:note$/.test(k)) { save(k, { ...v, ...(cur || {}) }); }
    else if (k === 'act') { const m = cur || {}; for (const d in v) { const a = m[d], b = v[d]; if (!a) { m[d] = b; continue; } for (const f of ['q', 'c', 'ms', 'xp', 'nw']) a[f] = Math.max(a[f] || 0, b[f] || 0); a.d = a.d || {}; for (const dk in (b.d || {})) { const x = a.d[dk] || [0, 0, 0], y = b.d[dk]; a.d[dk] = [Math.max(x[0], y[0]), Math.max(x[1], y[1]), Math.max(x[2], y[2])]; } } save(k, m); }
    else if (k === 'mst') { const m = cur || {}; for (const d in v) for (const md in v[d]) { m[d] = m[d] || {}; const x = m[d][md] || [0, 0], y = v[d][md]; m[d][md] = [Math.max(x[0], y[0]), Math.max(x[1], y[1])]; } save(k, m); }
    else if (k === 'meta') { const m = cur || {}; m.ach = { ...(v.ach || {}), ...(m.ach || {}) }; m.cnt = m.cnt || {}; for (const c in (v.cnt || {})) m.cnt[c] = Math.max(m.cnt[c] || 0, v.cnt[c] || 0); save(k, m); }
    else if (/:g$/.test(k)) { const m = cur || {}; for (const id in v) if (!m[id] || (v[id].t || 0) > (m[id].t || 0)) m[id] = v[id]; save(k, m); }
    else if (/:scope$/.test(k)) { if (!cur) save(k, v); }
    else if (!cur) save(k, v);
  }
  if (mode === 'replace' && K.cfg) Object.assign(cfg, DEF, K.cfg);
  cache.clear(); sets.clear();
  Object.assign(cfg, DEF, load('cfg', {}));
}
export function restoreSnapshot() { const s = parse(rawGet('snap')); if (!s) throw new Error('戻せるデータがありません'); const keep = rawGet('snap'); for (const k of allKeys()) if (k !== 'snap') { try { localStorage.removeItem(NS + k); } catch (e) { /* 無視 */ } } cache.clear(); sets.clear(); for (const k in s.keys) if (s.keys[k] !== null) save(k, s.keys[k]); try { localStorage.setItem(NS + 'snap', keep); } catch (e) { /* 無視 */ } Object.assign(cfg, DEF, load('cfg', {})); }
export function resetDeck(d) { snapshot(); for (const k of allKeys()) if (k.startsWith(d + ':') && !/:(fav|note|sel|ign)$/.test(k) && !/:scope$/.test(k)) { try { localStorage.removeItem(NS + k); } catch (e) { /* 無視 */ } cache.delete(k); } }
// 学習記録だけを消す(設定・退避データは残す)
export function clearProgress() { for (const k of allKeys()) if (k !== 'snap' && k !== 'cfg' && k !== 'migrated') { try { localStorage.removeItem(NS + k); } catch (e) { /* 無視 */ } } cache.clear(); sets.clear(); Object.assign(cfg, DEF, load('cfg', {})); }
export function resetAll() { snapshot(); for (const k of allKeys()) if (k !== 'snap') { try { localStorage.removeItem(NS + k); } catch (e) { /* 無視 */ } } cache.clear(); sets.clear(); Object.assign(cfg, DEF); }
export function storageInfo() { let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += (k.length + (localStorage.getItem(k) || '').length) * 2; } } catch (e) { /* 無視 */ } return n; }
