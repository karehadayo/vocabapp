// セッション(出題→解答→フィードバック→結果)の実行エンジン
import { cfg, favs, igns, notes, saveNotes, srsMap, saveSrs, pset } from './store.js';
import { schedule, levelOf, preview } from './srs.js';
import { touch as touchGrade, gradeId, LV } from './grade.js';
import * as stats from './stats.js';
import { speak, stopSpeak, sfx, haptic, recognize, canRecognize, hasTTS } from './audio.js';
import { esc, shuffle, normEn, lev, diffHTML, fmtDur, pct, sleep } from './util.js';
import { icon, confirmDlg, sheet, toast, confetti, ring, acts, dialog } from './ui.js';
import * as lib from './lib.js';

let S = null, host = null, keyHandler = null, tick = null, autoT = null;
export const init = h => { host = h; };
export const active = () => !!S;
const lang = () => S.deck.lang;
const tts = () => S.deck.tts !== false;
const $ = s => host.view.querySelector(s);

// ---------- 開始・終了 ----------
export function start(o) {
  if (!o.entries || !o.entries.length) { toast('出題できる問題がありません', { kind: 'ng' }); return false; }
  S = {
    q0: stats.today().q, ...o, queue: o.entries.map(e => ({ first: true, retry: 0, ...e })), done: 0, ok: 0, combo: 0, best: 0, results: [], missed: new Map(), introduced: new Set(),
    t0: Date.now(), ms: 0, xp: 0, locked: false, hint: 0, q: null, e: null, t1: 0, finished: false, shown: 0,
  };
  S.total = S.queue.length; S.firstTotal = S.total;
  if (S.ta) S.endAt = Date.now() + S.ta * 1000; else if (S.limit) S.endAt = Date.now() + S.limit * 1000;
  host.hideChrome(); bindKeys(); acts(actions);
  if (S.endAt) tick = setInterval(onTick, 250);
  next(); return true;
}
function teardown() {
  clearInterval(tick); tick = null; clearTimeout(autoT); stopSpeak();
  if (keyHandler) { document.removeEventListener('keydown', keyHandler, true); keyHandler = null; }
  S = null;
}
export async function requestQuit() {
  if (!S || S.finished) { teardown(); host.exit(); return true; }
  const ok = await confirmDlg('中断しますか?', S.done ? 'ここまでの記録は保存されています。' : 'まだ何も解答していません。', '中断する', true);
  if (ok) { teardown(); host.exit(); } return ok;
}
function onTick() {
  if (!S || S.finished) return;
  const left = Math.max(0, S.endAt - Date.now()), el = $('#stimer');
  if (el) { el.textContent = clock(left); el.classList.toggle('warn', left <= 10000); }
  if (left <= 0) finish();
}
const clock = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// ---------- 枠 ----------
function header() {
  const p = S.total ? Math.min(100, S.done / S.total * 100) : 0;
  const right = S.endAt ? `<div class="stimer" id="stimer">${clock(Math.max(0, S.endAt - Date.now()))}</div>` : `<div class="scnt">${Math.min(S.done + 1, S.total)} / ${S.total}</div>`;
  const score = S.ta ? `<span class="combo ok">${S.ok}</span>` : '';
  return `<div class="shead"><button class="icon-btn" data-act="s-quit" aria-label="中断する">${icon('x', 22)}</button><div class="prog"><i style="width:${S.endAt && S.ta ? 100 - Math.max(0, (S.endAt - Date.now()) / (S.ta * 1000)) * 100 : p}%"></i></div>${score}${S.combo >= 3 ? `<span class="combo">🔥${S.combo}</span>` : ''}${right}</div>`;
}
function frame(body, foot = '') {
  host.view.innerHTML = `<div class="sess">${header()}<div class="sbody" id="sbody">${body}</div><div class="sfoot" id="sfoot">${foot}</div></div>`;
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}
const tagChip = q => q.tag ? `<span class="qtag">${esc(q.tag)}</span>` : '';
function controls(q) {
  if (!q.replay) return '';
  if (q.hide) return `<div class="bigplay"><button class="playbtn" data-act="s-play" aria-label="もう一度聞く">${icon('speaker', 40)}</button>${q.slow ? `<button class="btn sec sm" data-act="s-play" data-slow="1">${icon('slow', 18)} ゆっくり</button>` : ''}</div>`;
  return `<div class="ctl"><button class="btn gh sm" data-act="s-play">${icon('speaker', 18)} もう一度</button>${q.slow ? `<button class="btn gh sm" data-act="s-play" data-slow="1">${icon('slow', 18)} ゆっくり</button>` : ''}</div>`;
}

// ---------- 出題 ----------
function recOf(e, q) { return q && q.key ? srsMap(S.deck.id)[q.key] : null; }
function next() {
  clearTimeout(autoT); if (!S) return;
  if (S.ta && Date.now() >= S.endAt) return finish();
  const e = S.queue.shift();
  if (!e) return finish();
  S.e = e; S.locked = false; S.hint = 0; S.picked = null;
  const d = S.deck;
  if (e.kind === 'new' && e.item && !S.introduced.has(e.item.wid)) { S.introduced.add(e.item.wid); S.queue.unshift(e); return intro(e); }
  let q;
  try {
    const mode = e.mode || d.smart(e.item, levelOf(srsMap(d.id)[e.item.key]));
    q = e.gen ? e.gen() : d.makeQ(mode, e.item, {});
  } catch (err) { console.error(err); toast('問題の作成に失敗しました', { kind: 'ng' }); S.done++; return next(); }
  S.q = q; S.t1 = Date.now();
  render(q);
}
function intro(e) {
  S.q = null;
  frame(`<div class="qcard"><span class="qtag new">新しい単語</span>${S.deck.introHTML(e.item)}</div>`, `<button class="btn pri lg blk" data-act="s-intro">覚えた!クイズに進む</button>`);
  if (cfg.autoSpeak && tts()) speak(S.deck.speakText(e.item.w), { lang: lang() });
}
function render(q) {
  if (q.type === 'choice') return renderChoice(q);
  if (q.type === 'input') return renderInput(q);
  if (q.type === 'order') return renderOrder(q);
  if (q.type === 'flash') return renderFlash(q);
  if (q.type === 'speak') return renderSpeak(q);
}
function autoplay(q) {
  if (!q.speak) return;
  if (q.hide || cfg.autoSpeak) speak(q.speak, { lang: lang() });
}
function renderChoice(q) {
  const noTTS = q.hide && !hasTTS;
  frame(`<div class="qcard">${tagChip(q)}${noTTS ? `<div class="note">この端末は読み上げに対応していないため、文字で表示します。</div><div class="qmean">${esc(q.speak)}</div>` : ''}${q.prompt}${noTTS ? '' : controls(q)}</div><div class="opts" role="group" aria-label="選択肢">${q.opts.map((t, i) => `<button class="opt" data-act="s-opt" data-i="${i}"><span class="k">${i + 1}</span><span class="t">${esc(t)}</span></button>`).join('')}</div><div id="fb"></div>`,
    `${cfg.confirm ? `<button class="btn pri lg blk" id="go" data-act="s-go" disabled>決定</button>` : ''}<button class="btn gh blk idk" data-act="s-idk">わからない</button>`);
  autoplay(q);
}
function renderInput(q) {
  frame(`<div class="qcard">${tagChip(q)}${q.prompt}${q.sub ? `<div>${q.sub}</div>` : ''}${controls(q)}</div><div class="inwrap"><input id="ans" class="ansin" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off" enterkeyhint="done" placeholder="${esc(q.placeholder || '')}" aria-label="答え"></div><div id="hintbox"></div><div id="fb"></div>`,
    `<div class="foot-row">${(q.hints && q.hints.length && cfg.hints) ? `<button class="btn sec" data-act="s-hint" id="hintbtn">${icon('bulb', 18)} ヒント</button>` : ''}<button class="btn sec" data-act="s-skip">わからない</button></div><button class="btn pri lg blk" data-act="s-submit">答える</button>`);
  const f = $('#ans'); f.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); submitInput(); } };
  autoplay(q); setTimeout(() => { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }, 60);
}
function renderOrder(q) {
  S.put = []; S.ids = shuffle(q.chips.map((_, i) => i));
  drawOrder(q);
}
function drawOrder(q) {
  const rest = S.ids.filter(i => !S.put.includes(i)), b = i => `<button class="chip-w" data-act="s-chip" data-i="${i}">${esc(q.chips[i])}</button>`;
  frame(`<div class="qcard">${tagChip(q)}${q.prompt}</div><div class="slot" aria-label="あなたの答え">${S.put.map(b).join('') || '<span class="muted">ここに並べる(タップで戻せます)</span>'}</div><div class="bank">${rest.map(b).join('')}</div><div id="fb"></div>`,
    `<div class="foot-row"><button class="btn sec" data-act="s-reset" ${S.put.length ? '' : 'disabled'}>${icon('undo', 18)} やり直す</button></div><button class="btn pri lg blk" data-act="s-order-ok" ${rest.length ? 'disabled' : ''}>解答する</button>`);
}
// ---------- カード ----------
function renderFlash(q) {
  const it = q.item, rec = srsMap(S.deck.id)[it.key];
  S.flipped = false;
  frame(`<div class="fwrap"><div class="fcard" id="fcard" data-act="s-flip" role="button" tabindex="0" aria-label="カードをめくる"><div class="finner"><div class="face front"><span class="qtag">${rec ? esc(LV[gradeId(S.deck, it.wid)].label) : '新規'}</span>${S.deck.flashFace(it, 'front')}<small class="fhint">タップでめくる</small></div><div class="face back">${S.deck.flashFace(it, 'back')}</div></div></div></div><div id="fb"></div>`,
    `<button class="btn pri lg blk" data-act="s-flip">答えを見る</button>`);
  const c = $('#fcard'); attachSwipe(c);
  if (cfg.flashSide !== 'back' && cfg.autoSpeak && tts()) speak(S.deck.speakText(it.w), { lang: lang() });
}
function flip() {
  if (!S || !S.q || S.q.type !== 'flash' || S.locked) return;
  const c = $('#fcard'); if (!c) return;
  S.flipped = !S.flipped; c.classList.toggle('flipped', S.flipped); sfx('flip');
  const rec = srsMap(S.deck.id)[S.q.item.key], pv = preview(rec);
  $('#sfoot').innerHTML = S.flipped ? `<div class="grades">${[['もう一度', 0, 'again'], ['難しい', 1, 'hard'], ['良い', 2, 'good'], ['簡単', 3, 'easy']].map(([l, g, c]) => `<button class="gbtn ${c}" data-act="s-grade" data-g="${g}"><b>${l}</b><small>${pv[g]}</small></button>`).join('')}</div>` : `<button class="btn pri lg blk" data-act="s-flip">答えを見る</button>`;
  if (S.flipped && cfg.flashSide === 'back' && cfg.autoSpeak && tts()) speak(S.deck.speakText(S.q.item.w), { lang: lang() });
}
function attachSwipe(c) {
  let x0 = 0, y0 = 0, dx = 0, drag = false, moved = false;
  c.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; dx = 0; drag = true; moved = false; });
  c.addEventListener('pointermove', e => { if (!drag) return; dx = e.clientX - x0; if (Math.abs(dx) > 8) moved = true; if (S && S.flipped && moved) { c.style.transform = `translateX(${dx}px) rotate(${dx / 25}deg)`; c.style.setProperty('--sw', Math.max(-1, Math.min(1, dx / 120))); c.classList.toggle('sw-r', dx > 20); c.classList.toggle('sw-l', dx < -20); } });
  const end = e => {
    if (!drag) return; drag = false; const w = S && S.flipped;
    c.style.transform = ''; c.classList.remove('sw-r', 'sw-l');
    if (moved) { c.dataset.noclick = '1'; setTimeout(() => delete c.dataset.noclick, 60); }
    if (w && Math.abs(dx) > 90) { gradeFlash(dx > 0 ? 2 : 0); }
    else if (!w && Math.abs(dx) > 70) flip();
  };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
}
function gradeFlash(g) {
  if (!S || !S.q || S.q.type !== 'flash' || !S.flipped || S.locked) return;
  S.locked = true; record(g > 0, { grade: g, skipFeedback: true }); S.done++;
  sfx(g > 0 ? 'ok' : 'ng', S.combo);
  next();
}
// ---------- 発音 ----------
function renderSpeak(q) {
  S.sp = { tries: 0, fallback: !canRecognize };
  frame(`<div class="qcard">${tagChip(q)}${q.prompt}${q.model === false ? '' : `<div class="ctl"><button class="btn gh sm" data-act="s-play-target">${icon('speaker', 18)} お手本</button><button class="btn gh sm" data-act="s-play-target" data-slow="1">${icon('slow', 18)} ゆっくり</button></div>`}</div><div id="spbox"></div><div id="fb"></div>`, '');
  drawSpeak(q);
}
function drawSpeak(q, msg = '') {
  const sp = S.sp, hidden = q.model === false;
  $('#spbox').innerHTML = sp.fallback
    ? `<div class="note">${canRecognize ? '音声認識が使えなかったため' : 'この端末では音声認識が使えないため'}、自己チェックにします。${hidden ? '答えを声に出して言ってから、「答えを見る」で確認しましょう。' : 'お手本を聞いて、声に出して言ってみましょう。'}</div>${sp.revealed ? `<div class="ansrow"><span class="muted">答え</span> <b>${esc(q.target)}</b></div>` : ''}`
    : `<div class="micwrap"><button class="mic ${sp.on ? 'on' : ''}" data-act="s-mic" aria-label="話す">${icon('mic', 38)}</button><div class="micmsg" aria-live="polite">${msg || (sp.on ? '聞いています…' : 'マイクを押して話す')}</div></div>`;
  $('#sfoot').innerHTML = sp.fallback
    ? (hidden && !sp.revealed ? `<button class="btn pri lg blk" data-act="s-reveal">答えを見る</button>` : `<div class="foot-row"><button class="btn sec" data-act="s-self" data-v="0">${hidden ? '言えなかった' : 'もう一度練習'}</button><button class="btn pri" data-act="s-self" data-v="1">言えた</button></div>`)
    : `<div class="foot-row"><button class="btn sec" data-act="s-skip">パス</button></div>`;
}
function startMic() {
  const q = S.q, sp = S.sp; if (!q || S.locked || sp.on) return;
  stopSpeak(); sp.on = true; drawSpeak(q);
  S.rec = recognize({
    lang: lang(),
    onResult: alts => { sp.on = false; judgeSpeech(alts); },
    onEnd: got => { if (sp.on) { sp.on = false; if (!got) drawSpeak(q, '聞き取れませんでした。もう一度どうぞ'); } },
    onError: err => { sp.on = false; if (err === 'no-speech' || err === 'aborted') return drawSpeak(q, '聞き取れませんでした。もう一度どうぞ'); sp.fallback = true; drawSpeak(q); },
  });
}
function judgeSpeech(alts) {
  const q = S.q, t = normEn(q.target);
  if (q.kind === 'word') {
    const best = alts.map(normEn).map(a => ({ a, d: lev(a, t) })).sort((x, y) => x.d - y.d)[0] || { a: '', d: 9 };
    const ok = best.d === 0 || (t.length >= 5 && best.d <= 1 && !best.a.includes(' '));
    return answered(ok, { given: alts[0] || '', note: ok ? (best.d ? '「' + esc(alts[0]) + '」と聞き取れました(ほぼOK)' : '') : `「${esc(alts[0] || '')}」と聞き取られました` });
  }
  const tw = t.split(' '), hw = normEn(alts[0] || '').split(' ').filter(Boolean);
  const L = Array.from({ length: tw.length + 1 }, () => new Array(hw.length + 1).fill(0));
  for (let i = tw.length - 1; i >= 0; i--) for (let j = hw.length - 1; j >= 0; j--) L[i][j] = tw[i] === hw[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const matched = new Set(); let i = 0, j = 0; while (i < tw.length && j < hw.length) { if (tw[i] === hw[j]) { matched.add(i); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  const ratio = tw.length ? matched.size / tw.length : 0, ok = ratio >= .8;
  const shown = tw.map((w, k) => `<span class="${matched.has(k) ? 'okc' : 'ngc'}">${esc(w)}</span>`).join(' ');
  answered(ok, { given: alts[0] || '', note: `一致 ${Math.round(ratio * 100)}%:<div class="speech">${shown}</div>` });
}
// ---------- 解答 ----------
function selectOpt(i) {
  if (S.locked) return;
  const q = S.q; if (!q || q.type !== 'choice') return;
  if (cfg.confirm) {
    S.picked = i; host.view.querySelectorAll('.opt').forEach((b, k) => b.classList.toggle('sel', k === i));
    const go = $('#go'); if (go) go.disabled = false; sfx('tap'); return;
  }
  answerChoice(i);
}
function answerChoice(i) {
  if (S.locked || i == null) return;
  const q = S.q, ok = i >= 0 && q.opts[i] === q.ans;
  host.view.querySelectorAll('.opt').forEach((b, k) => {
    b.disabled = true; b.classList.remove('sel');
    if (S.exam) { if (k === i) b.classList.add('sel'); return; } // 模擬テストでは正誤を見せない
    if (q.opts[k] === q.ans) b.classList.add('right'); else if (k === i) b.classList.add('wrong'); else b.classList.add('dim');
  });
  answered(ok, { given: i >= 0 ? q.opts[i] : '', skipped: i < 0 });
}
const normAns = (s, jp) => { s = String(s).normalize('NFKC').trim(); if (jp) return s.replace(/\s+/g, '').replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)); return s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' '); };
function submitInput(skip = false) {
  if (S.locked) return;
  const q = S.q, f = $('#ans'); if (!f) return;
  const given = skip ? '' : f.value; if (!skip && !given.trim()) { f.focus(); return; }
  const g = normAns(given, q.jp), acc = q.accept.map(a => normAns(a, q.jp));
  const ok = !skip && acc.includes(g);
  f.disabled = true; f.classList.add(ok ? 'right' : 'wrong');
  const near = !ok && !skip && !q.jp && q.accept[0].length >= 4 && lev(g, acc[0]) <= 1;
  answered(ok, { given: given.trim(), skipped: skip, near, hinted: S.hint > 0 });
}
function answerOrder() {
  if (S.locked) return;
  const q = S.q, mine = S.put.map(i => q.chips[i]).join(' '), ok = mine === q.solution;
  answered(ok, { given: mine });
}
function answered(ok, info = {}) {
  if (S.locked) return; S.locked = true; S.lockAt = Date.now();
  const q = S.q, e = S.e;
  record(ok, info);
  if (info.skipFeedback) return;
  S.done++;
  if (S.exam) { S.results.push({ q, ok, given: info.given }); sfx('tap'); setTimeout(() => { if (S) next(); }, 180); return; }
  if (S.ta) { sfx(ok ? 'ok' : 'ng', S.combo); const sb = $('#sbody'); sb && sb.classList.add(ok ? 'flash-ok' : 'flash-ng'); setTimeout(() => { if (S) next(); }, ok ? 280 : 650); return; }
  S.results.push({ q, ok, given: info.given });
  sfx(ok ? 'ok' : 'ng', S.combo); haptic(ok ? 12 : [30, 40, 30]);
  showFeedback(ok, info);
  { const mk = q.wid != null ? q.wid : (q.key || q.prompt); if (!ok && !S.missed.has(mk)) S.missed.set(mk, { q, e }); }
}
// 記録(SRS・統計・XP・再出題)
function record(ok, info = {}) {
  const q = S.q, e = S.e, d = S.deck, first = e.first !== false;
  const ms = Math.min(Date.now() - S.t1, 30000); S.ms += ms;
  const combo0 = S.combo;
  if (ok) { S.combo++; S.best = Math.max(S.best, S.combo); } else S.combo = 0;
  let xp = ok ? (first ? 10 + Math.min(5, combo0) : 3) : 2;
  if (info.hinted) xp = Math.max(4, xp - 4);
  S.xp += xp;
  if (q.key && e.srs !== false && first) {
    const Pm = srsMap(d.id), w = d.byId(q.wid), had = !!Pm[q.key];
    const wordHas = w && w._items.some(x => Pm[x.key]);
    let g = info.grade != null ? info.grade : ok ? (info.hinted ? 1 : (q.typed && ms < 8000 ? 3 : 2)) : 0;
    if (!had && !wordHas) stats.logNew(d.id, 1);
    Pm[q.key] = schedule(Pm[q.key], g); saveSrs(d.id);
    touchGrade(d, q.wid);   // 新出(C)の語は、学習したら B(定着中)になる
  }
  if (first && S.onAnswer) { try { S.onAnswer({ q, e, ok, info }); } catch (err) { console.error(err); } }
  stats.logAnswer({ deck: d.id, mode: q.mode, ok, ms, xp });
  if (first) { if (ok) S.ok++; if (info.skipFeedback) { S.results.push({ q, ok, given: '' }); if (!ok) { const mk = q.wid != null ? q.wid : q.key; if (!S.missed.has(mk)) S.missed.set(mk, { q, e }); } } }
  if (!ok && cfg.retry && !S.exam && !S.ta && (e.retry || 0) < 2 && q.type !== 'speak') {
    const copy = { ...e, retry: (e.retry || 0) + 1, first: false, kind: 'review' };
    S.queue.splice(Math.min(3, S.queue.length), 0, copy); S.total++;
  }
}
function showFeedback(ok, info) {
  const q = S.q, fb = $('#fb'); if (!fb) return;
  const d = S.deck, wid = q.wid, w = wid != null ? d.byId(wid) : null;
  let head;
  if (ok) head = `<div class="fb-h ok">${icon('check', 22)} 正解!${S.combo >= 3 ? ` <span class="combo-t">${S.combo}連続</span>` : ''}</div>`;
  else if (info.skipped) head = `<div class="fb-h ng">${icon('x', 22)} 正解はこちら</div>`;
  else head = `<div class="fb-h ng">${icon('x', 22)} ${info.near ? '惜しい!' : '不正解'}</div>`;
  let ansBlock = '';
  if (q.type === 'choice' && !ok) ansBlock = `<div class="ansrow"><span class="muted">正解</span> <b>${esc(q.ans)}</b></div>`;
  if (q.type === 'input') {
    if (ok) ansBlock = info.hinted ? '<div class="muted">ヒントを使ったので、復習は少し早めに出ます</div>' : '';
    else { const df = info.given ? diffHTML(q.accept[0], info.given) : null; ansBlock = `<div class="ansrow"><span class="muted">正解</span> <b>${esc(q.accept[0])}</b></div>${df ? `<div class="ansrow"><span class="muted">あなた</span> <span class="mono">${df.mine}</span></div>` : ''}`; }
  }
  if (q.type === 'order') ansBlock = ok ? '' : `<div class="ansrow"><span class="muted">あなたの答え</span> ${esc(info.given)}</div>`;
  if (q.type === 'speak') ansBlock = info.note ? `<div class="ansrow">${info.note}</div>` : '';
  const nt = w ? notes(d.id)[wid] : '', favOn = w && favs(d.id).has(wid), ignOn = w && igns(d.id).has(wid);
  const act = w ? `<div class="fb-act"><button class="btn gh sm" data-act="s-fav">${icon('star', 18, favOn ? 'fill' : '')} <span>${favOn ? 'お気に入り済' : 'お気に入り'}</span></button><button class="btn gh sm" data-act="s-note">${icon('note', 18)} メモ</button><button class="btn gh sm" data-act="s-ign">${icon('check', 18)} <span>${ignOn ? '出題に戻す' : '覚えた(除外)'}</span></button></div>${nt ? `<div class="note">📝 ${esc(nt)}</div>` : ''}` : '';
  fb.innerHTML = `<div class="fb ${ok ? 'ok' : 'ng'}" role="status">${head}${ansBlock}<div class="fb-b">${q.explain || ''}</div>${act}</div>`;
  fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  $('#sfoot').innerHTML = `<button class="btn pri lg blk" data-act="s-next" id="nxt">次へ</button>`;
  const after = q.after;
  let p = Promise.resolve();
  if (after && cfg.autoSpeak) p = speak(after, { lang: lang() });
  if (ok && cfg.autoNext && !S.exam) { const nx = $('#nxt'); if (nx) nx.classList.add('auto'); p.then(() => { autoT = setTimeout(() => { if (S && S.locked && S.q === q) next(); }, Math.max(600, cfg.nextDelay * 1000)); }); }
}

// ---------- 結果 ----------
function finish() {
  if (!S || S.finished) return; S.finished = true; clearInterval(tick); clearTimeout(autoT); stopSpeak();
  const d = S.deck, n = S.firstTotal, ms = Date.now() - S.t0;
  // 時間切れ・中断で残った問題は不正解扱い(試験のみ)
  if (S.exam) { S.queue.forEach(e => { S.results.push({ q: { prompt: '(未解答)', type: 'choice', ans: '—', mode: 'skip', explain: '', opts: [] }, ok: false, given: '' }); }); }
  const acc = S.ta ? null : pct(S.ok, Math.max(1, S.firstTotal));
  const perfect = !S.ta && S.firstTotal >= 10 && S.ok === S.firstTotal && !S.exam;
  let bonus = 20; if (perfect) { bonus += 30; stats.bump('perfect'); }
  if (S.exam && !S.check) { stats.bump('exam', acc, true); bonus += acc >= 80 ? 20 : 0; }
  if (S.ta) { stats.bump('ta', S.ok, true); bonus = S.ok; }
  stats.addXp(bonus); S.xp += bonus;
  const goalHit = S.q0 < cfg.goal && stats.today().q >= cfg.goal; S.goalHit = goalHit; if (goalHit) { stats.addXp(30); S.xp += 30; }
  const ach = stats.checkAch(lib.masteredTotal(host.decks()));
  S.ach = ach; S.perfect = perfect;
  S.extra = ''; if (S.onFinish) { try { S.extra = S.onFinish(S) || ''; } catch (err) { console.error(err); } }
  sfx('done'); if ((acc !== null && acc >= 80) || (S.ta && S.ok >= 10) || goalHit) confetti();
  ach.forEach((a, i) => setTimeout(() => toast(`${a.ic} 実績解除: ${esc(a.name)}`, { kind: 'ok', ms: 3200 }), 900 + i * 400));
  summary(ms, acc);
}
function summary(ms, acc) {
  const d = S.deck, st = stats.streak(), miss = [...S.missed.values()];
  const title = S.sumTitle ? S.sumTitle : S.ta ? `${S.ok}問正解!` : S.exam ? (acc >= 90 ? '素晴らしい!' : acc >= 70 ? 'よくできました' : 'もう少し!') : (acc >= 90 ? '素晴らしい!' : acc >= 60 ? 'おつかれさま!' : 'ここからが伸びしろ!');
  const missRows = miss.map(({ q, e }) => { const w = q.wid != null ? d.byId(q.wid) : null; if (!w) return ''; return `<a class="row" href="#/word/${esc(q.wid)}"><span class="grow"><b>${esc(d.title(w))}</b> <small class="muted">${esc(d.sub(w))}</small><div class="muted s">${esc(d.gloss(w))}</div></span>${tts() ? `<button class="spk" data-act="spk" data-t="${esc(d.speakText(w))}" aria-label="発音">${icon('speaker', 18)}</button>` : ''}</a>`; }).filter(Boolean);
  const missN = missRows.length;
  const review = S.exam ? `<h3 class="h3">答え合わせ</h3><div class="card">${S.results.map((r, i) => `<div class="rv ${r.ok ? 'ok' : 'ng'}"><span class="rv-n">${i + 1}</span><div class="grow">${r.q.prompt}<div class="rv-a">${r.ok ? '' : `あなた: <b>${esc(r.given || '(未解答)')}</b> → `}正解: <b>${esc(r.q.ans || (r.q.accept && r.q.accept[0]) || r.q.solution || '')}</b></div></div></div>`).join('')}</div>` : '';
  const ring1 = S.ta ? ring(Math.min(100, S.ok * 3), { size: 132, stroke: 12, label: S.ok, sub: '問正解', color: 'var(--ac)' }) : ring(acc, { size: 132, stroke: 12, label: acc + '%', sub: `${S.ok}/${S.firstTotal}`, color: acc >= 80 ? 'var(--ok)' : acc >= 50 ? 'var(--ac)' : 'var(--warn)' });
  host.view.innerHTML = `<div class="sum"><div class="sum-top">${ring1}<h2>${title}</h2><p class="muted">${S.ta ? `${S.ta}秒チャレンジ` : `${S.ok}/${S.firstTotal}問正解`} ・ ${fmtDur(ms)}</p></div>
  <div class="grid3"><div class="stat"><b>+${S.xp}</b><small>獲得XP</small></div><div class="stat"><b>${S.best}</b><small>最高コンボ</small></div><div class="stat"><b>${st.cur}日</b><small>連続学習</small></div></div>
  ${S.extra || ''}
  ${S.goalHit ? `<div class="card pad center">🎉 今日の目標(${cfg.goal}問)を達成しました! <b>+30XP</b></div>` : ''}${S.perfect ? '<div class="card pad center">🎯 パーフェクト!</div>' : ''}${S.ach.length ? `<div class="card pad">${S.ach.map(a => `<div class="ach-line">${a.ic} <b>${esc(a.name)}</b> <span class="muted">${esc(a.desc)}</span></div>`).join('')}</div>` : ''}
  ${S.exam ? review : missN ? `<h3 class="h3">間違えた語 <small>${missN}</small></h3><div class="card list">${missRows.join('')}</div>` : ''}
  <div class="sum-act">${S.again ? `<button class="btn pri lg blk" data-act="s-again">${S.kind === 'smart' ? '続けて学習する' : 'もう一度'}</button>` : ''}${missN && S.kind !== 'weak' ? `<button class="btn sec lg blk" data-act="s-redo">間違えた語を復習する</button>` : ''}<button class="btn gh lg blk" data-act="s-home">ホームへ</button></div></div>`;
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); host.showChrome(true);
}

// ---------- アクション ----------
function playAudio(t) { if (!S || !S.q) return; const slow = t.dataset.slow === '1'; speak(S.q.replay || S.q.speak, { lang: lang(), slow }); }
function editNote() {
  const d = S.deck, wid = S.q.wid; const all = notes(d.id);
  sheet(`<textarea id="nt" class="ta" rows="5" placeholder="覚え方・気づいたことなど">${esc(all[wid] || '')}</textarea><button class="btn pri lg blk" id="nsave">保存</button>`, { title: 'メモ', onMount: sh => { const t = sh.body.querySelector('#nt'); setTimeout(() => t.focus(), 80); sh.body.querySelector('#nsave').onclick = () => { const v = t.value.trim(); if (v) all[wid] = v; else delete all[wid]; saveNotes(d.id); sh.close(); toast('メモを保存しました', { kind: 'ok' }); }; } });
}
const actions = {
  's-quit': () => requestQuit(),
  's-opt': t => selectOpt(+t.dataset.i),
  's-go': () => { if (S.picked != null) answerChoice(S.picked); },
  's-idk': () => answerChoice(-1),
  's-next': () => { if (S && S.locked) next(); },
  's-intro': () => { if (!S) return; sfx('tap'); next(); },
  's-play': t => playAudio(t),
  's-play-target': t => speak(S.q.target, { lang: lang(), slow: t.dataset.slow === '1' }),
  's-hint': () => {
    const q = S.q; if (!q || S.locked || !q.hints) return; const h = q.hints[Math.min(S.hint, q.hints.length - 1)]; const hb = $('#hintbox');
    if (h.speak) speak(h.speak, { lang: lang() }); else if (h.html) hb.innerHTML += `<div class="hintline">${h.html}</div>`;
    S.hint++; if (S.hint >= q.hints.length) { const b = $('#hintbtn'); if (b) b.disabled = true; } const f = $('#ans'); f && f.focus();
  },
  's-skip': () => { if (S.q.type === 'speak') answered(false, { skipped: true, given: '' }); else submitInput(true); },
  's-submit': () => submitInput(),
  's-chip': t => { const i = +t.dataset.i; if (S.locked) return; S.put.includes(i) ? S.put.splice(S.put.indexOf(i), 1) : S.put.push(i); sfx('tap'); drawOrder(S.q); },
  's-reset': () => { S.put = []; drawOrder(S.q); },
  's-order-ok': () => answerOrder(),
  's-flip': (t, e) => { const c = $('#fcard'); if (c && c.dataset.noclick) return; if (e && e.target.closest('.spk')) return; flip(); },
  's-grade': t => gradeFlash(+t.dataset.g),
  's-mic': () => startMic(),
  's-reveal': () => { S.sp.revealed = true; if (tts()) speak(S.q.target, { lang: lang() }); drawSpeak(S.q); },
  's-self': t => { const ok = t.dataset.v === '1'; if (S.locked) return; if (!ok) { if (S.q.model === false) return answered(false, { given: '' }); speak(S.q.target, { lang: lang() }); return; } answered(true, { given: '' }); },
  's-fav': t => { const d = S.deck, wid = S.q.wid, on = favs(d.id).toggle(wid); t.querySelector('span').textContent = on ? 'お気に入り済' : 'お気に入り'; t.querySelector('svg').classList.toggle('fill', on); sfx('tap'); },
  's-note': () => editNote(),
  's-ign': t => { const d = S.deck, wid = S.q.wid, on = igns(d.id).toggle(wid); t.querySelector('span').textContent = on ? '出題に戻す' : '覚えた(除外)'; toast(on ? 'この単語は出題されなくなります' : '出題に戻しました'); },
  's-again': () => { const f = S.again; teardown(); f && f(); },
  's-redo': () => {
    const d = S.deck, seen = new Set(), items = [];
    [...S.missed.values()].forEach(m => { const w = m.q.wid != null ? d.byId(m.q.wid) : null; if (w && !seen.has(m.q.wid)) { seen.add(m.q.wid); items.push(...(m.e.item ? [m.e.item] : w._items.slice(0, 1))); } });
    teardown();
    if (items.length) host.startWeak(d, items); else host.exit();
  },
  's-home': () => { teardown(); host.exit(); },
};
function bindKeys() {
  keyHandler = e => {
    if (!S || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target.tagName || '').toLowerCase(), typing = tag === 'input' || tag === 'textarea';
    if (document.querySelector('.dlg-wrap,.sheet-wrap')) return;
    if (e.key === 'Escape') { e.preventDefault(); requestQuit(); return; }
    if (S.finished) return;
    const q = S.q;
    if (!q) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); actions['s-intro'](); } return; }
    if (S.locked) { if ((e.key === 'Enter' || e.key === ' ') && !S.exam && !S.ta && q.type !== 'flash' && Date.now() - (S.lockAt || 0) > 250) { e.preventDefault(); next(); } return; }
    if (q.type === 'choice' && /^[1-9]$/.test(e.key)) { const i = +e.key - 1; if (i < q.opts.length) { e.preventDefault(); selectOpt(i); } }
    else if (q.type === 'choice' && e.key === 'Enter' && cfg.confirm && S.picked != null) { e.preventDefault(); answerChoice(S.picked); }
    else if (q.type === 'choice' && (e.key === ' ' || e.key === 'r') && q.replay && !typing) { e.preventDefault(); speak(q.replay, { lang: lang() }); }
    else if (q.type === 'flash') {
      if (!S.flipped && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); flip(); }
      else if (S.flipped && /^[1-4]$/.test(e.key)) { e.preventDefault(); gradeFlash(+e.key - 1); }
      else if (S.flipped && e.key === 'ArrowRight') gradeFlash(2); else if (S.flipped && e.key === 'ArrowLeft') gradeFlash(0);
      else if (e.key === 'p' && tts()) speak(S.deck.speakText(q.item.w), { lang: lang() });
    }
    else if (q.type === 'input' && e.key === 'Tab' && q.hints && q.hints.length) { e.preventDefault(); actions['s-hint'](); }
    else if (q.type === 'input' && (e.key === '/' || e.key === '?') && q.replay) { e.preventDefault(); speak(q.replay, { lang: lang() }); }
  };
  document.addEventListener('keydown', keyHandler, true);
}

export const finished = () => !!(S && S.finished);
export const dispose = () => teardown();
export async function confirmLeave() {
  if (!S || S.finished) return true;
  return confirmDlg('中断しますか?', S.done ? 'ここまでの記録は保存されています。' : 'まだ何も解答していません。', '中断する', true);
}
