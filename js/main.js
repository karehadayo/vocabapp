// アプリの起点: ルーティング・共通アクション・セッション起動
import { $, esc, shuffle, pick } from './util.js';
import * as store from './store.js';
import * as stats from './stats.js';
import * as lib from './lib.js';
import * as session from './session.js';
import * as cloud from './cloud.js';
import { speak, stopSpeak } from './audio.js';
import { icon, acts, gact, bindDelegation, toast, confirmDlg, dialog } from './ui.js';
import * as grade from './grade.js';
import * as check from './check.js';
import * as checkScreen from './screens/check.js';
import eng from './decks/eng.js';
import kobun from './decks/kobun.js';
import { homeHTML } from './screens/home.js';
import { studyHTML } from './screens/study.js';
import * as wordsScreen from './screens/words.js';
import * as detail from './screens/detail.js';
import * as statsScreen from './screens/stats.js';
import * as settings from './screens/settings.js';
import * as notebook from './screens/notebook.js';
import { mountGrammar, mountExtra } from './screens/grammar.js';
import { openScope } from './screens/scope.js';
import { maybeShowPatchNotes } from './patchnotes.js';

const { cfg } = store;
const DECKS = { eng, kobun };
const loading = {};
let deck = null;
const view = $('#view'), topEl = $('#top'), navEl = $('#nav');
const NAV = [['home', 'ホーム', 'home'], ['study', '学習', 'study'], ['words', '単語', 'words'], ['stats', '記録', 'stats'], ['settings', '設定', 'gear']];

// ---------- テーマ ----------
export function applyTheme() {
  const mq = matchMedia('(prefers-color-scheme: dark)'), dark = cfg.theme === 'dark' || (cfg.theme === 'auto' && mq.matches), r = document.documentElement;
  r.dataset.theme = dark ? 'dark' : 'light'; r.dataset.accent = cfg.accent; r.style.setProperty('--fs', cfg.fs);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', dark ? '#0f1220' : '#f5f6fb');
}

// ---------- 共通の枠 ----------
function setTop({ title = '', back = null, deck: showDeck = false } = {}) {
  const st = stats.streak();
  topEl.innerHTML = showDeck
    ? `<div class="deckseg" role="tablist" aria-label="デッキ">${Object.values(DECKS).map(x => `<button role="tab" aria-selected="${x.id === deck.id}" class="${x.id === deck.id ? 'on' : ''}" data-act="deck" data-id="${x.id}"><span aria-hidden="true">${x.icon}</span>${esc(x.name)}</button>`).join('')}</div><span class="streak${st.cur ? '' : ' off'}" title="連続学習日数">${icon('flame', 18)}<b>${st.cur}</b></span>`
    : `${back ? `<a class="icon-btn" href="${back}" aria-label="戻る">${icon('left', 22)}</a>` : ''}<h1>${esc(title)}</h1><span class="grow"></span>`;
}
function setNav(tab) {
  navEl.innerHTML = NAV.map(([k, l, ic]) => `<a href="#/${k}" data-tab="${k}" class="${k === tab ? 'on' : ''}" ${k === tab ? 'aria-current="page"' : ''}>${icon(ic, 24)}<span>${l}</span></a>`).join('');
}
const go = p => { location.hash = '#' + p; };
const mountCtx = () => ({ d: deck, decks: Object.values(DECKS).filter(x => x.words.length), view, setTop, go, host });

// ---------- ルート ----------
const ROUTES = [
  [/^\/home$/, () => { setNav('home'); setTop({ deck: true }); view.innerHTML = installBanner() + homeHTML(deck, { meta: stats.meta() }); acts({}); }],
  [/^\/study$/, () => { setNav('study'); setTop({ deck: true }); view.innerHTML = studyHTML(deck); acts({}); }],
  [/^\/words$/, () => { setNav('words'); wordsScreen.mount(mountCtx()); }],
  [/^\/word\/(.+)$/, m => { setNav('words'); detail.mount({ ...mountCtx(), id: deck.id === 'kobun' ? +m[1] : decodeURIComponent(m[1]) }); }],
  [/^\/stats$/, () => { setNav('stats'); statsScreen.mount(mountCtx()); }],
  [/^\/check$/, () => { setNav('study'); checkScreen.mount(mountCtx()); }],
  [/^\/settings$/, () => { setNav('settings'); settings.mount(mountCtx()); }],
  [/^\/notebook$/, () => { setNav('study'); notebook.mount(mountCtx()); }],
  [/^\/grammar$/, () => { setNav('study'); mountGrammar(mountCtx()); }],
  [/^\/extra\/(.+)$/, m => { setNav('study'); mountExtra({ ...mountCtx(), id: m[1] }); }],
];
const memo = {};
let curHash = '';
async function route() {
  const h = location.hash.replace(/^#/, '') || '/home', path = h.split('?')[0];
  if (session.active() && path !== '/session') {
    if (!(await session.confirmLeave())) { history.pushState({ sess: 1 }, '', '#/session'); return; }
    session.dispose(); document.body.classList.remove('sess-mode');
  }
  if (path === '/session') { if (!session.active()) location.replace('#/home'); return; }
  if (!deck) return;
  memo[curHash] = scrollY; curHash = path;
  document.body.classList.remove('sess-mode');
  try { grade.initGrades(deck); check.maybeExtend(deck); } catch (e) { console.error(e); }
  for (const [re, fn] of ROUTES) { const m = path.match(re); if (m) { stopSpeak(); try { fn(m); } catch (e) { console.error(e); view.innerHTML = `<div class="empty"><p>画面を表示できませんでした</p><a class="btn sec" href="#/home">ホームへ</a></div>`; } afterRender(path); return; } }
  location.replace('#/home');
}
function afterRender(path) {
  view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
  scrollTo(0, path === '/words' ? (memo['/words'] || 0) : 0);
  const t = topEl.querySelector('h1'); if (t) document.title = t.textContent + ' - 単語アプリ'; else document.title = '単語アプリ';
}

// ---------- セッションの起動 ----------
const host = {
  view, decks: () => Object.values(DECKS), applyTheme,
  hideChrome: () => document.body.classList.add('sess-mode'),
  showChrome: summary => { if (!summary) document.body.classList.remove('sess-mode'); },
  exit() { document.body.classList.remove('sess-mode'); if (history.state && history.state.sess) history.back(); else location.replace('#/home'); },
  startWeak: (d, items) => startWeak(d, items), startWord: (d, w) => startWord(d, w),
};
session.init(host);
function begin(o) {
  if (!o.entries || !o.entries.length) { toast(o.emptyMsg || '出題できる問題がありません', { kind: 'ng' }); return; }
  if (location.hash !== '#/session') history.pushState({ sess: 1 }, '', '#/session'); else history.replaceState({ sess: 1 }, '', '#/session');
  session.start({ deck, ...o });
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { /* 無視 */ }
}
function startSmart({ ahead = false } = {}) {
  const d = deck, entries = lib.buildSmart(d, { ahead });
  if (!entries.length) { if (!ahead) { toast('今日の分は完了しています。先取り学習を始めます', { kind: 'ok' }); return startSmart({ ahead: true }); } return toast('出題できる単語がありません。出題範囲を確認してください', { kind: 'ng' }); }
  begin({ deck: d, title: '今日の学習', kind: 'smart', entries, again: () => startSmart({ ahead: lib.plan(d).due.length === 0 }) });
}
function startMode(id) {
  const d = deck, m = d.mode(id); if (!m) return toast('この出題形式は使えません', { kind: 'ng' });
  const entries = lib.entriesFor(d, id, cfg.len, lib.scopeItems(d));
  begin({ deck: d, title: m.label, kind: 'mode', entries, again: () => { deck = d; startMode(id); }, emptyMsg: 'この範囲に対象の問題がありません' });
}
function startWeak(d = deck, items) {
  const its = shuffle(items || lib.weakItems(d)).slice(0, cfg.len);
  begin({ deck: d, title: '苦手を克服', kind: 'weak', entries: its.map(it => ({ item: it, kind: 'review', srs: true })), again: () => startWeak(d), emptyMsg: '苦手な単語はまだありません' });
}
function startFav() {
  const d = deck, its = shuffle(lib.favItems(d)).slice(0, cfg.len);
  begin({ deck: d, title: 'お気に入りを復習', kind: 'fav', entries: its.map(it => ({ item: it, kind: 'review', srs: true })), again: () => startFav(), emptyMsg: '★をつけた単語がありません。単語の詳細画面で★をつけましょう' });
}
function startExam() {
  const d = deck, its = shuffle(lib.scopeItems(d).filter(it => !lib.isIgn(d, it))).slice(0, cfg.exam);
  const entries = its.map(it => { let m = d.smart(it, 2); if (m === 'listen') m = 'choiceJE'; return { item: it, mode: m, srs: true }; });
  begin({ deck: d, title: '模擬テスト', kind: 'exam', exam: true, entries, again: () => startExam(), emptyMsg: '出題範囲に単語がありません' });
}
function startTA() {
  const d = deck, its = shuffle(lib.scopeItems(d).filter(it => !lib.isIgn(d, it)));
  if (!its.length) return toast('出題範囲に単語がありません', { kind: 'ng' });
  const entries = []; for (let i = 0; i < 300; i++) entries.push({ item: its[i % its.length], mode: pick(['choiceEJ', 'choiceJE']), srs: false });
  begin({ deck: d, title: 'タイムアタック', kind: 'ta', ta: 60, entries, again: () => startTA() });
}
function startWord(d, w) {
  const entries = [];
  w._items.forEach(it => { ['choiceEJ', 'choiceJE'].forEach(m => entries.push({ item: it, mode: m, srs: false })); if (d.id === 'eng' && it.sn.sentences.length) entries.push({ item: it, mode: 'clc', srs: false }); if (cfg.typing) entries.push({ item: it, mode: d.id === 'eng' ? 'spell' : 'recall', srs: false }); });
  begin({ deck: d, title: d.title(w), kind: 'word', entries, again: () => startWord(d, w) });
}

// ---------- 習熟度チェック・定着テスト ----------
async function startPlacement() {
  const d = deck, n = grade.units(d).length;
  const per = await dialog({
    title: '習熟度チェック',
    body: `<p>各${d.id === 'eng' ? 'セクション' : '範囲'}から数語ずつ出題して、今の実力をはかります。結果に合わせて、学習の開始位置・出題範囲・単語の評価(C・B・A)を自動で決めます。</p><p class="muted s">答えは最後にまとめて確認できます。わからない問題は「わからない」で飛ばしてOKです。</p>`,
    actions: [{ label: 'キャンセル', value: 0 }, { label: `さくっと(約${n}問)`, value: 1 }, { label: `ふつう(約${n * 2}問)`, kind: 'pri', value: 2 }, { label: `じっくり(約${n * 3}問)`, value: 3 }], dismiss: 0,
  });
  if (!per) return;
  const entries = check.planPlacement(d, per), res = new Map();
  begin({ deck: d, title: '習熟度チェック', kind: 'check', exam: true, check: true, sumTitle: 'チェック完了!', entries, emptyMsg: '出題できる単語がありません',
    onAnswer: ({ q, ok }) => { if (q.wid != null) res.set(q.wid, { ok, key: q.key }); }, onFinish: () => check.finishPlacement(d, res, per) });
}
function startTest() {
  const d = deck, entries = check.planTest(d), res = new Map();
  if (!entries.length) return toast('定着テストの対象になる単語がまだありません', { kind: 'ng' });
  begin({ deck: d, title: '定着テスト', kind: 'check', exam: true, check: true, sumTitle: '定着テスト完了!', entries,
    onAnswer: ({ q, e, ok, info }) => { if (q.wid != null) res.set(q.wid, { ok: ok && !info.hinted, from: e.from }); }, onFinish: () => check.finishTest(d, res) });
}

// ---------- 共通アクション ----------
gact('spk', t => speak(t.dataset.t, { lang: deck.lang, slow: t.dataset.slow === '1' }));
gact('deck', async t => { const id = t.dataset.id; if (id === deck.id) return; try { deck = await ensure(id); store.set('deck', id); route(); } catch (e) { toast('データを読み込めませんでした', { kind: 'ng' }); } });
gact('go-smart', t => startSmart({ ahead: t.dataset.ahead === '1' }));
gact('go-mode', t => startMode(t.dataset.mode));
gact('go-weak', () => startWeak(deck));
gact('go-fav', () => startFav());
gact('go-exam', () => startExam());
gact('go-ta', () => startTA());
gact('go-notebook', () => go('/notebook'));
gact('go-check', () => go('/check'));
gact('ck-placement', () => startPlacement());
gact('ck-test', () => startTest());
gact('ck-range', () => { grade.autoRange(deck); toast('出題範囲を更新しました', { kind: 'ok' }); route(); });
gact('ck-auto', t => { const p = grade.plcOf(deck); if (p) { p.auto = t.checked; grade.savePlc(deck, p); if (p.auto) grade.autoRange(deck); } route(); });
gact('go-grammar', () => go('/grammar'));
gact('go-extra', t => go('/extra/' + t.dataset.id));
gact('open-scope', () => openScope(deck, () => route()));
gact('set-len', t => { store.set('len', +t.dataset.v); route(); });
gact('go-backup', () => go('/settings'));
gact('install', async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; route(); });
gact('hide-onb', () => { const m = stats.meta(); m.onb = 1; store.save('meta', m); route(); });
gact('hide-install', () => { const m = stats.meta(); m.installHide = Date.now(); store.save('meta', m); route(); });

// ---------- ホーム画面に追加の案内 ----------
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; if ((location.hash || '#/home') === '#/home') route(); });
function installBanner() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const m = stats.meta(); if (standalone || (m.installHide && Date.now() - m.installHide < 30 * 864e5)) return '';
  const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (deferredInstall) return `<div class="banner"><span>アプリとしてインストールすると、オフラインでも使えます</span><span class="grow"></span><button class="btn pri sm" data-act="install">インストール</button><button class="icon-btn" data-act="hide-install" aria-label="閉じる">${icon('x', 16)}</button></div>`;
  if (iOS) return `<div class="banner"><span>共有ボタン → 「ホーム画面に追加」でアプリのように使えます</span><span class="grow"></span><button class="icon-btn" data-act="hide-install" aria-label="閉じる">${icon('x', 16)}</button></div>`;
  return '';
}

// ---------- 起動 ----------
function ensure(id) {
  if (!loading[id]) loading[id] = DECKS[id].load().then(() => DECKS[id]).catch(e => { delete loading[id]; throw e; });
  return loading[id];
}
async function boot() {
  const fresh = store.allKeys().length === 0;
  store.migrate(); applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  bindDelegation(document.body);
  store.on('storage-error', () => toast('保存できませんでした(プライベートモードや容量不足の可能性)', { kind: 'ng', ms: 5000 }));
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeak(); });
  let lastErr = 0; const onErr = e => { console.error(e.error || e.reason || e); if (Date.now() - lastErr > 8000) { lastErr = Date.now(); toast('エラーが発生しました。うまく動かないときは再読み込みしてください', { kind: 'ng' }); } };
  window.addEventListener('error', onErr); window.addEventListener('unhandledrejection', onErr);
  const q = new URLSearchParams(location.search).get('deck');
  if (q && DECKS[q]) { store.set('deck', q); history.replaceState(null, '', location.pathname + location.hash); }
  view.innerHTML = `<div class="loading"><div class="spin"></div><p>読み込み中…</p></div>`;
  try {
    deck = await ensure(DECKS[cfg.deck] ? cfg.deck : 'eng');
    Object.keys(DECKS).forEach(k => ensure(k).catch(() => { }));
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="empty"><p>データを読み込めませんでした。<br>通信状況を確認して、もう一度お試しください。</p><button class="btn pri" onclick="location.reload()">再読み込み</button></div>`; return;
  }
  navEl.hidden = false; topEl.hidden = false;
  if (!location.hash) history.replaceState(null, '', '#/home');
  route();
  cloud.init({ onPulled: () => route(), busy: () => session.active() });
  registerSW();
  maybeShowPatchNotes(fresh);
}
function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.addEventListener('updatefound', () => { const nw = reg.installing; if (nw) nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('新しいバージョンがあります', { ms: 12000, action: { label: '更新', fn: () => nw.postMessage('SKIP_WAITING') } }); }); });
  }).catch(() => { });
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had || reloading) return; reloading = true; location.reload(); });
}
boot();
