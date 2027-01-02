// パッチノート: 新しい版を公開したら PATCHES の先頭に追記する(新しい順)
import { load, save, VERSION } from './store.js';
import { esc } from './util.js';
import { dialog, sheet } from './ui.js';

// tag: new=新機能 / add=追加 / fix=修正 / chg=変更
export const PATCHES = [
  { v: '2.3.2', date: '2027.01.03', items: [
    { tag: 'add', text: '英単語に Section 6 の17語(554〜570番 candidate 〜 physician)を追加し、登録語が1000語になりました🎉' },
  ] },
  { v: '2.3.1', date: '2027.01.03', items: [
    { tag: 'add', text: '英単語に Section 5・6 の77語(477〜553番 code 〜 fellow)と、訳し方のイメージ9語分を追加しました。' },
  ] },
  { v: '2.3.0', date: '2027.01.03', items: [
    { tag: 'add', text: '単語の詳細に「訳し方のイメージ」を追加しました(主な前置詞と多義語)。' },
    { tag: 'add', text: '英単語に Section 5 の76語(401〜476番 demonstrate 〜 norm)を追加しました。' },
  ] },
  { v: '2.2.5', date: '2026.12.30', items: [
    { tag: 'add', text: '英単語に Section 4 の62語(339〜400番 extend 〜 nevertheless)を追加しました。' },
    { tag: 'fix', text: '一部の派生語の表示崩れを直し、「〜」や読点などの表記を統一しました。' },
  ] },
  { v: '2.2.4', date: '2026.12.30', items: [
    { tag: 'add', text: '英単語に Section 3・4 の78語(261〜338番 conflict 〜 combine)を追加しました。' },
  ] },
  { v: '2.2.3', date: '2026.12.29', items: [
    { tag: 'add', text: '英単語に Section 10 の9語(942〜950番 formation 〜 workforce)を追加しました。' },
  ] },
  { v: '2.2.2', date: '2026.12.29', items: [
    { tag: 'add', text: '英単語に Section 10 の50語(951〜1000番 mill 〜 nonetheless)を追加しました。' },
  ] },
  { v: '2.2.1', date: '2026.12.29', items: [
    { tag: 'add', text: '英単語に Section 10 の41語(901〜941番 chase 〜 privilege)を追加しました。' },
  ] },
  { v: '2.2.0', date: '2026.12.24', items: [
    { tag: 'new', text: '習熟度チェックを追加しました。テストで今の実力をはかり、学習の開始位置・出題範囲を自動で決めて、単語を C・B・A に分けます。' },
    { tag: 'new', text: '定着テストを追加しました。毎週土曜日(設定で変更可)に、B の語は正解で A へ。A になってしばらくたった語も出題し、間違えると B に戻ります。' },
    { tag: 'chg', text: '単語の状態表示を「未学習・学習中・復習中・習得」から C 未定着 / B 定着中 / A 定着 に変更しました。これまでの記録は自動で引き継がれます。' },
    { tag: 'chg', text: 'A(定着)の語は、毎日の学習の新規・復習には出ず、定着テストで確認します。' },
  ] },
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
