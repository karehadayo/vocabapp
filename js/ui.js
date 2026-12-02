// UI部品: アイコン・ダイアログ・トースト・シート・紙吹雪・イベント委譲
import { esc } from './util.js';

const P = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5h4v5"/>',
  study: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  words: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5Z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M9 8h6"/>',
  stats: '<path d="M4 20V11"/><path d="M10 20V5"/><path d="M16 20v-7"/><path d="M21 20H3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  flame: '<path d="M12 22c4 0 7-2.8 7-7 0-3.5-2.2-5.2-3.5-7.6-.8-1.5-.8-3-.6-4.4-3 1.2-5.3 3.8-6.2 6.6-.4 1.300-.3 2.600.3 3.800-1.100-.3-1.900-1.200-2.300-2.300C4.800 12.200 5 13.500 5 15c0 4.200 3 7 7 7Z"/>',
  speaker: '<path d="M11 5 6.500 9H3v6h3.500L11 19V5Z"/><path d="M15.500 8.500a5 5 0 0 1 0 7"/><path d="M18.500 5.500a9 9 0 0 1 0 13"/>',
  slow: '<path d="M11 5 6.500 9H3v6h3.500L11 19V5Z"/><path d="M15 10.500v3"/><path d="M18 9v6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>',
  star: '<path d="m12 3 2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.9L12 3Z"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  x: '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  up: '<path d="m5 15 7-7 7 7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  play: '<path d="M7 4.500v15l12-7.500-12-7.500Z"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.500 2"/><path d="M9 2h6"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0V4Z"/><path d="M8 6H4v1a4 4 0 0 0 4 4"/><path d="M16 6h4v1a4 4 0 0 1-4 4"/><path d="M12 14v4"/><path d="M8 21h8"/>',
  download: '<path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/>',
  upload: '<path d="M12 16V5"/><path d="m7 9 5-5 5 5"/><path d="M5 20h14"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m6 7 1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L19 9a2.800 2.800 0 0 0-4-4L4 16v4Z"/><path d="m13.500 6.500 4 4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  eye: '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  shuffle: '<path d="M3 7h3.500c5 0 6 10 11 10H21"/><path d="M3 17h3.500c1.800 0 3-1 4-2.200"/><path d="M14 8.200c1-.7 2-1.200 3.500-1.200H21"/><path d="m18 4 3 3-3 3"/><path d="m18 14 3 3-3 3"/>',
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  filter: '<path d="M4 5h16l-6 8v6l-4-2v-4L4 5Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M8 3v4"/><path d="M16 3v4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
  note: '<path d="M5 3h10l4 4v14H5Z"/><path d="M14 3v5h5"/><path d="M8 13h8"/><path d="M8 17h5"/>',
  cards: '<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
  ear: '<path d="M6 9a6 6 0 1 1 12 0c0 3-2 4-3 6s-1 4-3.500 4A3.500 3.500 0 0 1 8 15.500"/><path d="M9.500 9a2.500 2.500 0 0 1 5 0"/>',
  pen: '<path d="M4 20l1-4L17 4l3 3L8 19l-4 1Z"/><path d="m14 7 3 3"/>',
  book: '<path d="M12 6c-2-1.500-4.500-2-8-2v14c3.500 0 6 .5 8 2 2-1.500 4.500-2 8-2V4c-3.500 0-6 .5-8 2Z"/><path d="M12 6v14"/>',
  tree: '<path d="M12 22V12"/><path d="M12 12c0-4 3-6 6-6 0 4-2 6-6 6Z"/><path d="M12 15c0-3-2-5-6-5 0 3 2 5 6 5Z"/>',
  moon: '<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4 6.500 6.500 0 0 0 20 14.500Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  skip: '<path d="m5 4 10 8-10 8V4Z"/><path d="M19 5v14"/>',
  bulb: '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2.100h5c0-.9.400-1.600 1-2.100A6 6 0 0 0 12 3Z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',
  more: '<path d="M5 12h.01"/><path d="M12 12h.01"/><path d="M19 12h.01"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
export const icon = (n, s = 22, extra = '') => `<svg class="ic ${extra}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
export const iconFill = (n, s = 22, extra = '') => icon(n, s, 'fill ' + extra);

// ---- イベント委譲 ----
let screenActs = {}; const globalActs = {};
export const acts = o => { screenActs = o || {}; };
export const gact = (n, f) => { globalActs[n] = f; };
export function bindDelegation(root) {
  ['click', 'input', 'change'].forEach(ev => root.addEventListener(ev, e => {
    for (let t = e.target.closest ? e.target.closest('[data-act]') : null; t; t = t.parentElement ? t.parentElement.closest('[data-act]') : null) {
      if ((t.dataset.on || 'click') !== ev) continue;
      const fn = screenActs[t.dataset.act] || globalActs[t.dataset.act];
      if (fn) { fn(t, e); return; }
    }
  }));
}

// ---- レイヤー(ダイアログ・シート・トースト) ----
const layer = () => document.getElementById('layer');
let lockCount = 0;
const lock = on => { lockCount += on ? 1 : -1; document.documentElement.classList.toggle('noscroll', lockCount > 0); };
export function dialog({ title, body = '', actions = [{ label: 'OK', kind: 'pri', value: true }], dismiss = null }) {
  return new Promise(res => {
    const w = document.createElement('div'); w.className = 'dlg-wrap';
    w.innerHTML = `<div class="dlg" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><div class="dlg-b">${body}</div><div class="dlg-a">${actions.map((a, i) => `<button class="btn ${a.kind || 'sec'}" data-i="${i}">${esc(a.label)}</button>`).join('')}</div></div>`;
    const done = v => { w.classList.add('out'); lock(false); setTimeout(() => w.remove(), 160); document.removeEventListener('keydown', key, true); res(v); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); done(dismiss); } };
    w.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) done(actions[+b.dataset.i].value); else if (e.target === w) done(dismiss); });
    document.addEventListener('keydown', key, true);
    layer().appendChild(w); lock(true);
    const f = w.querySelector('.btn.pri,.btn.dng') || w.querySelector('.btn'); f && f.focus();
  });
}
export const confirmDlg = (title, body, ok = 'OK', danger = false) => dialog({ title, body: `<p>${body}</p>`, actions: [{ label: 'キャンセル', value: false }, { label: ok, kind: danger ? 'dng' : 'pri', value: true }], dismiss: false });
export const alertDlg = (title, body) => dialog({ title, body: `<p>${body}</p>` });

export function sheet(html, { title = '', onMount, onClose } = {}) {
  const w = document.createElement('div'); w.className = 'sheet-wrap';
  w.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="sheet-h"><span class="grab"></span><b>${esc(title)}</b><button class="icon-btn" data-sheet-x aria-label="閉じる">${icon('x', 20)}</button></div><div class="sheet-b">${html}</div></div>`;
  const close = () => { w.classList.add('out'); lock(false); document.removeEventListener('keydown', key, true); setTimeout(() => { w.remove(); onClose && onClose(); }, 180); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-sheet-x]')) close(); });
  document.addEventListener('keydown', key, true);
  layer().appendChild(w); lock(true);
  const api = { el: w, body: w.querySelector('.sheet-b'), close };
  onMount && onMount(api); return api;
}
let toastTimer;
export function toast(msg, { kind = 'info', ms = 2600, action } = {}) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); layer().appendChild(t); }
  t.className = 'toast ' + kind + ' show';
  t.innerHTML = `<span>${msg}</span>${action ? `<button class="toast-a">${esc(action.label)}</button>` : ''}`;
  if (action) t.querySelector('.toast-a').onclick = () => { t.classList.remove('show'); action.fn(); };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ---- 紙吹雪 ----
export function confetti(ms = 1800) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.className = 'confetti'; layer().appendChild(c);
  const W = c.width = innerWidth * devicePixelRatio, H = c.height = innerHeight * devicePixelRatio, g = c.getContext('2d');
  const cols = ['#4a63f5', '#7a5af8', '#12a150', '#f59e0b', '#e5484d', '#06b6d4'];
  const ps = Array.from({ length: 110 }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 16 * devicePixelRatio, vy: (-Math.random() * 14 - 4) * devicePixelRatio, s: (5 + Math.random() * 7) * devicePixelRatio, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[Math.random() * cols.length | 0] }));
  const t0 = performance.now();
  (function f(t) {
    const k = (t - t0) / ms; g.clearRect(0, 0, W, H);
    ps.forEach(p => { p.vy += .45 * devicePixelRatio; p.x += p.vx; p.y += p.vy; p.r += p.vr; g.save(); g.globalAlpha = Math.max(0, 1 - k * k); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); g.restore(); });
    if (k < 1) requestAnimationFrame(f); else c.remove();
  })(t0);
}

// ---- 小さな描画部品 ----
export function ring(pct, { size = 120, stroke = 12, label = '', sub = '', color = 'var(--ac)' } = {}) {
  const r = (size - stroke) / 2, C = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--ring-bg)" stroke-width="${stroke}"/><circle class="ring-v" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p / 100)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><div class="ring-t"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
}
export const stackBar = parts => { const t = parts.reduce((a, p) => a + p.v, 0) || 1; return `<div class="stack">${parts.map(p => `<i style="width:${p.v / t * 100}%;background:${p.c}" title="${esc(p.l)} ${p.v}"></i>`).join('')}</div>`; };

export function pagerHTML(page, pages) {
  if (pages <= 1) return '';
  return `<div class="pager"><button class="btn sec sm" data-act="pg" data-d="-1" ${page <= 0 ? 'disabled' : ''}>${icon('left', 16)} 前へ</button><select data-act="pgsel" data-on="change" aria-label="ページ">${Array.from({ length: pages }, (_, i) => `<option value="${i}" ${i === page ? 'selected' : ''}>${i + 1} / ${pages}ページ</option>`).join('')}</select><button class="btn sec sm" data-act="pg" data-d="1" ${page >= pages - 1 ? 'disabled' : ''}>次へ ${icon('right', 16)}</button></div>`;
}
