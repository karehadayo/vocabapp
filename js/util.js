// 共通ユーティリティ
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function shuffle(a) { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[r[i], r[j]] = [r[j], r[i]]; } return r; }
export const pick = a => a[Math.random() * a.length | 0];
export const uniq = a => [...new Set(a)];
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const debounce = (f, ms = 150) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };

// 日付: 午前4時を一日の境目にする(深夜の学習を前日分として数える)
export const DAY = 864e5, ROLL = 4 * 36e5;
export function dayStart(ts = Date.now()) { const d = new Date(ts - ROLL); d.setHours(0, 0, 0, 0); return d.getTime() + ROLL; }
export function dayKey(ts = Date.now()) { const d = new Date(ts - ROLL); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
export const keyToDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const fmtDur = ms => { const s = Math.round(ms / 1000); if (s < 60) return s + '秒'; const m = Math.floor(s / 60); if (m < 60) return m + '分' + (s % 60 ? (s % 60) + '秒' : ''); const h = Math.floor(m / 60); return h + '時間' + (m % 60) + '分'; };
export function relDay(ts, now = Date.now()) {
  const n = Math.round((dayStart(ts) - dayStart(now)) / DAY);
  if (n <= 0) return '今日'; if (n === 1) return '明日'; if (n < 7) return n + '日後'; if (n < 60) return Math.round(n / 7) + '週間後'; return Math.round(n / 30) + 'か月後';
}
export const ivLabel = days => days <= 0 ? '10分' : days < 1.5 ? '1日' : days < 14 ? Math.round(days) + '日' : days < 60 ? Math.round(days / 7) + '週' : Math.round(days / 30) + 'か月';

// 編集距離
export function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const c = [i];
    for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[n];
}
// 入力と正解のずれを色付きで示す(LCSで整列)
export function diffHTML(ans, given) {
  const a = [...ans], g = [...given], m = a.length, n = g.length;
  const L = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = a[i] === g[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, mine = '', right = '';
  while (i < m || j < n) {
    if (i < m && j < n && a[i] === g[j]) { mine += esc(g[j]); right += esc(a[i]); i++; j++; }
    else if (j < n && (i >= m || L[i][j + 1] >= L[i + 1][j])) { mine += `<u class="dx">${esc(g[j])}</u>`; j++; }
    else { right += `<u class="dm">${esc(a[i])}</u>`; i++; }
  }
  return { mine, right };
}
export const normEn = s => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
export function download(name, text, type = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
export const readFile = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(f); });
export const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
export const fmtNum = n => Number(n).toLocaleString('ja-JP');
export const fetchJSON = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
