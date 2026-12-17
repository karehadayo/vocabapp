// パッチノート: 新しい版を公開したら PATCHES の先頭に追記する(新しい順)
import { load, save, VERSION } from './store.js';
import { esc } from './util.js';
import { dialog, sheet } from './ui.js';

// tag: new=新機能 / add=追加 / fix=修正 / chg=変更
export const PATCHES = [
  { v: '2.1.5', date: '2026.12.17', items: [
    { tag: 'new', text: 'パッチノートを追加しました。更新後の初回起動時に変更点がポップアップで表示されます。' },
    { tag: 'new', text: '設定 → 「このアプリ」から過去のパッチノートをいつでも見られます。' },
  ] },
  { v: '2.1.4', date: '2026.12.11', items: [
    { tag: 'add', text: '英単語に Section 9 の41語(860〜900番 prospect 〜 likewise)を追加しました。' },
  ] },
];
const TAG = { new: ['新機能', 'new'], add: ['追加', 'add'], fix: ['修正', 'fix'], chg: ['変更', 'chg'] };
const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
const html = list => `<div class="pn">${list.map(p => `<section><h4>v${esc(p.v)}<span>${esc(p.date)}</span></h4><ul>${p.items.map(i => { const t = TAG[i.tag] || TAG.chg; return `<li><i class="pn-tag ${t[1]}">${t[0]}</i>${esc(i.text)}</li>`; }).join('')}</ul></section>`).join('')}</div>`;

// 設定画面から: 全履歴
export function showPatchNotes() { return sheet(html(PATCHES), { title: 'パッチノート' }); }

// 起動時: 前回見た版より新しい分だけをポップアップ表示(初回利用者には出さない)
export function maybeShowPatchNotes(fresh) {
  const seen = load('seenPatch', null);
  if (seen === VERSION) return;
  save('seenPatch', VERSION);
  if (fresh && seen === null) return;
  const list = PATCHES.filter(p => seen === null || cmp(p.v, seen) > 0).slice(0, 3);
  if (!list.length) return;
  dialog({ title: `アップデート v${VERSION}`, body: html(list), actions: [{ label: '閉じる', kind: 'pri', value: true }], dismiss: true });
}
