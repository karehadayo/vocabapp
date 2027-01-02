// 英単語デッキ: データ読み込み・出題生成・表示用HTML
import { esc, shuffle, pick, uniq, fetchJSON } from '../util.js';
import { cfg } from '../store.js';
import { icon } from '../ui.js';
import { sentenceList } from '../screens/grammar.js';

let M, S = {}, words = [], items = [], byId = new Map(), byWord = new Map(), GR = [], E = { roots: [] };
const L = k => (M && M.pos[k]) || '';
const mean = it => it.sn.meaning.join('、');
// 意味の文中に答えの単語が含まれる場合(例: deal の「deal with ~」)は「＿＿ with ~」のように隠す
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const maskMean = it => mean(it).replace(new RegExp('(^|[^A-Za-z])(' + [it.w.word, ...(it.w.alt || [])].map(reEsc).join('|') + ')(?![A-Za-z])', 'gi'), '$1＿＿');
const sentsOf = it => it.sn.sentences.map(id => S[id]).filter(Boolean);
const spk = (t, extra = '') => `<button class="spk" data-act="spk" data-t="${esc(t)}" aria-label="発音を聞く">${icon('speaker', 18)}</button>${extra}`;
const posTag = k => `<span class="pos">${esc(L(k))}</span>`;
const wl = (w, label) => { const r = byWord.get(String(w).toLowerCase()); return r ? `<a class="wl" href="#/word/${r.id}">${esc(label ?? w)}</a>` : `<span class="wl dim">${esc(label ?? w)}</span>`; };

// 例文のチップ(並べ替え)
const PROPER = new Set();
const chips = s => {
  const a = []; s.tokens.forEach(t => { if (t.pos === 'punct' && a.length) a[a.length - 1] += t.t; else a.push(t.t); });
  a[a.length - 1] = a[a.length - 1].replace(/[.?!]$/, '');
  const t0 = s.tokens[0];
  if (a[0] !== 'I' && !(t0.pos === 'n' && PROPER.has(t0.t))) a[0] = a[0][0].toLowerCase() + a[0].slice(1);
  return a;
};
const hl = (s, a, b) => { const p = s.tokens.map(t => esc(t.t)); p[a] = '<mark>' + p[a]; p[b] += '</mark>'; return p.join(' ').replace(/\s+([.,;:?!])/g, '$1'); };
const surf = s => s.tokens[s.target.tokenIndex].t.toLowerCase();
const shape = s => { const t = s.tokens[s.target.tokenIndex]; return t.pos + '|' + (t.form || '') + '|' + (t.tense || ''); };
const sentHTML = (s, hlTarget = true) => {
  const h = hlTarget ? hl(s, s.target.tokenIndex, s.target.tokenIndex) : esc(s.text);
  return `<div class="ex"><div class="ex-t">${h} ${spk(s.text)}</div><div class="ex-j">${esc(s.ja)}</div></div>`;
};
const pattern = w => { const a = [...w]; return a.map((c, i) => i === 0 || /[^a-z]/i.test(c) ? c : '_').join(' ') + `　(${w.replace(/\s/g, '').length}文字)`; };

// ---- 出題の生成 ----
function distractItems(it, count = 3) {
  const r = mean(it), ms = new Set(it.sn.meaning), seen = new Set([r]), out = [];
  const cand = items.filter(x => x.w.id !== it.w.id && mean(x) !== r && !x.sn.meaning.some(m => ms.has(m)));
  const same = shuffle(cand.filter(x => x.sn.pos === it.sn.pos)), rest = shuffle(cand.filter(x => x.sn.pos !== it.sn.pos));
  for (const x of [...same.slice(0, 40), ...rest]) { const m = mean(x); if (!seen.has(m)) { seen.add(m); out.push(x); if (out.length >= count) break; } }
  return out;
}
const distract = (it, count = 3) => distractItems(it, count).map(mean);
function choiceEJ(it) {
  const r = mean(it);
  return {
    type: 'choice', mode: 'choice', tag: '英→日', wid: it.wid, key: it.key,
    prompt: `<div class="qword">${esc(it.w.word)}</div><div class="qsub">${esc(it.w.ipa)} ${posTag(it.sn.pos)}</div>`,
    speak: it.w.word, replay: it.w.word, opts: shuffle([r, ...distract(it)]), ans: r, explain: explain(it),
  };
}
function choiceJE(it) {
  const ms = new Set(it.sn.meaning), bad = new Set([it.w.word, ...(it.w.synonyms || [])]);
  const ok = x => x.w.id !== it.w.id && !bad.has(x.w.word) && !x.sn.meaning.some(m => ms.has(m));
  const same = shuffle(items.filter(x => ok(x) && x.sn.pos === it.sn.pos)).map(x => x.w.word), rest = shuffle(items.filter(ok)).map(x => x.w.word);
  const ds = uniq([...same.slice(0, 30), ...rest]).slice(0, 3);
  return {
    type: 'choice', mode: 'choice', tag: '日→英', wid: it.wid, key: it.key,
    prompt: `<div class="qlabel">次の意味にあたる英単語は?</div><div class="qmean">${esc(maskMean(it))}</div><div class="qsub">${posTag(it.sn.pos)}</div>`,
    opts: shuffle([it.w.word, ...ds]), ans: it.w.word, explain: explain(it), after: it.w.word,
  };
}
const choice = (it, dir = cfg.dir) => dir === 'ej' ? choiceEJ(it) : dir === 'je' ? choiceJE(it) : (Math.random() < .5 ? choiceEJ(it) : choiceJE(it));
function spell(it) {
  const w = it.w.word;
  return {
    type: 'input', mode: 'spell', tag: 'スペル', wid: it.wid, key: it.key,
    prompt: `<div class="qlabel">意味に合う英単語を入力しよう</div><div class="qmean">${esc(maskMean(it))}</div><div class="qsub">${posTag(it.sn.pos)}</div>`,
    accept: [w, ...(it.w.alt || [])], placeholder: '英単語を入力',
    hints: [{ label: 'ヒント(文字数)', html: `<span class="mono">${esc(pattern(w))}</span>` }, { label: '発音を聞く', speak: w }],
    explain: explain(it), after: w, typed: true,
  };
}
function cloze(it, mc) {
  const ss = sentsOf(it); if (!ss.length) return choice(it);
  const s = pick(ss), ti = s.target.tokenIndex, ans = surf(s);
  const txt = s.tokens.map((t, i) => i === ti ? '<span class="blank">＿＿＿＿＿</span>' : esc(t.t)).join(' ').replace(/\s+([.,;:?!])/g, '$1');
  const prompt = `<p class="qsent">${txt}</p><p class="qja">${esc(s.ja)}</p>`;
  const exp = explain(it, s);
  if (mc) {
    const oth = Object.values(S).filter(x => x.target.wordId !== it.w.id), sh = shape(s);
    let pool = [...(ans === it.w.word.toLowerCase() ? it.w.confusable || [] : []), ...oth.filter(x => shape(x) === sh).map(surf)];
    pool = uniq(shuffle(pool).map(x => x.toLowerCase())).filter(x => x !== ans);
    if (pool.length < 3) pool = [...pool, ...shuffle(uniq(oth.map(surf)).filter(x => x !== ans && !pool.includes(x)))];
    return { type: 'choice', mode: 'clc', tag: '穴埋め', wid: it.wid, key: it.key, prompt, opts: shuffle([ans, ...pool.slice(0, 3)]), ans, explain: exp, after: s.text };
  }
  return {
    type: 'input', mode: 'cls', tag: '穴埋め(入力)', wid: it.wid, key: it.key, prompt,
    sub: `<span class="hintline">ヒント: ${ans.length}文字、頭文字は「${esc(ans[0])}」(文中の形で答える)</span>`,
    accept: [ans, ...(ans === it.w.word.toLowerCase() ? it.w.alt || [] : [])], placeholder: '空欄に入る語', hints: [], explain: exp, after: s.text, typed: true,
  };
}
function clozeVoice(it) {
  const ss = sentsOf(it); if (!ss.length) return speakQ(it);
  const s = pick(ss), ti = s.target.tokenIndex, ans = surf(s);
  const txt = s.tokens.map((t, i) => i === ti ? '<span class="blank">＿＿＿＿＿</span>' : esc(t.t)).join(' ').replace(/\s+([.,;:?!])/g, '$1');
  return { type: 'speak', mode: 'clv', tag: '穴埋め(音声)', wid: it.wid, key: it.key, kind: 'word', model: false, target: ans, prompt: `<div class="qlabel">空欄に入る語を声に出して答えよう</div><p class="qsent">${txt}</p><p class="qja">${esc(s.ja)}</p>`, explain: explain(it, s) };
}
function listenWord(it) {
  const r = maskMean(it);
  return {
    type: 'choice', mode: 'listen', tag: '聞き取り', wid: it.wid, key: it.key, hide: true,
    prompt: `<div class="qlabel">音声を聞いて、意味を選ぼう</div>`, speak: it.w.word, replay: it.w.word, slow: true,
    opts: shuffle([r, ...distractItems(it).map(maskMean)]), ans: r, explain: explain(it),
  };
}
function dictation(it) {
  const w = it.w.word;
  return {
    type: 'input', mode: 'dict', tag: 'ディクテーション', wid: it.wid, key: it.key, hide: true,
    prompt: `<div class="qlabel">音声を聞いて、つづりを入力しよう</div><div class="qsub">${posTag(it.sn.pos)}</div>`,
    speak: w, replay: w, slow: true, accept: [w, ...(it.w.alt || [])], placeholder: '聞こえた英単語',
    hints: [{ label: 'ヒント(文字数)', html: `<span class="mono">${esc(pattern(w))}</span>` }, { label: '意味を見る', html: `<span>${esc(maskMean(it))}</span>` }], explain: explain(it), typed: true,
  };
}
function listenSent(s) {
  const others = shuffle(Object.values(S).filter(x => x.id !== s.id && x.ja !== s.ja));
  const near = others.filter(x => Math.abs(x.ja.length - s.ja.length) < 10).slice(0, 12);
  const ds = uniq([...near, ...others].map(x => x.ja)).slice(0, 3);
  return {
    type: 'choice', mode: 'lsent', tag: '例文リスニング', wid: s.target.wordId, key: null, hide: true,
    prompt: `<div class="qlabel">英文を聞いて、意味が合う日本語を選ぼう</div>`, speak: s.text, replay: s.text, slow: true,
    opts: shuffle([s.ja, ...ds]), ans: s.ja, explain: `<div class="exs">${sentHTML(s, false)}</div>`,
  };
}
function readQ(s) {
  return { type: 'speak', mode: 'read', tag: '音読チェック', wid: s.target.wordId, key: null, kind: 'sent', target: s.text, prompt: `<div class="qlabel">英文を声に出して読もう</div><p class="qsent">${esc(s.text)}</p><p class="qja">${esc(s.ja)}</p>`, explain: `<div class="exs">${sentHTML(s, false)}</div>` };
}
function speakQ(it) {
  return { type: 'speak', mode: 'speak', tag: '発音チェック', wid: it.wid, key: null, kind: 'word', target: it.w.word, prompt: `<div class="qlabel">声に出して発音しよう</div><div class="qword">${esc(it.w.word)}</div><div class="qsub">${esc(it.w.ipa)} ${posTag(it.sn.pos)}</div><div class="qja">${esc(mean(it))}</div>`, explain: explain(it) };
}
function synQ(it) {
  const w = it.w, ant = w.ant || [], syn = w.synonyms || [];
  if (!syn.length && !ant.length) return choice(it);
  const useAnt = ant.length && (!syn.length || Math.random() < .3);
  const right = pick(useAnt ? ant : syn);
  const own = new Set([w.word.toLowerCase(), ...syn.map(x => x.toLowerCase()), ...ant.map(x => x.toLowerCase())]);
  const pool = uniq(words.filter(x => x.id !== w.id).flatMap(x => [x.word, ...(x.synonyms || [])])).filter(x => !own.has(x.toLowerCase()) && x.toLowerCase() !== right.toLowerCase());
  const ds = shuffle(pool).slice(0, 3);
  return {
    type: 'choice', mode: 'syn', tag: useAnt ? '反意語' : '類義語', wid: it.wid, key: null,
    prompt: `<div class="qlabel">「${esc(w.word)}」と${useAnt ? '反対の意味' : '意味が近い'}の語は?</div><div class="qword">${esc(w.word)}</div><div class="qsub">${esc(mean(it))}</div>`,
    speak: null, opts: shuffle([right, ...ds]), ans: right, explain: explain(it), after: null,
  };
}
const REG = { past: w => w + (/e$/.test(w) ? 'd' : 'ed'), pp: w => w + (/e$/.test(w) ? 'd' : 'ed'), '3sg': w => w + 's', ing: w => w.replace(/e$/, '') + 'ing', plural: w => w + 's' };
const FL = { '3sg': '三人称単数現在形', past: '過去形', pp: '過去分詞形', ing: '-ing形', plural: '複数形' };
function formKinds(w) {
  const f = w.forms || {}, k = [];
  if (w.senses.some(s => s.pos === 'v')) ['3sg', 'past', 'pp', 'ing'].forEach(x => { if (f[x]) k.push(x); });
  if (w.senses.some(s => s.pos === 'n') && f.plural && f.plural !== w.word) k.push('plural');
  return k;
}
function formsQ(it) {
  const w = it.w, f = w.forms, ks = formKinds(w);
  if (!ks.length) return choice(it);
  const weighted = ks.flatMap(k => Array(f[k] !== REG[k](w.word) ? 3 : 1).fill(k));
  const k = pick(weighted), right = f[k];
  return {
    type: 'input', mode: 'forms', tag: '活用・複数形', wid: it.wid, key: null,
    prompt: `<div class="qlabel">「${esc(w.word)}」の${FL[k]}は?</div><div class="qword">${esc(w.word)}</div><div class="qsub">${esc(mean(it))}</div>`,
    accept: [right, ...(k === 'pp' && f.pp2 ? [f.pp2] : [])], placeholder: '英語で入力', hints: [{ label: 'ヒント(文字数)', html: `<span class="mono">${esc(pattern(right))}</span>` }],
    explain: explain(it) + `<div class="kvl"><span>原形</span><b>${esc(w.word)}</b>${['3sg', 'past', 'pp', 'ing', 'plural'].filter(x => f[x] && formKinds(w).includes(x)).map(x => `<span>${FL[x]}</span><b>${esc(f[x])}${x === 'pp' && f.pp2 ? ' / ' + esc(f.pp2) : ''}</b>`).join('')}</div>`, typed: true,
  };
}
function derQ(it) {
  const w = it.w, ds = (w.der || []); if (!ds.length) return choice(it);
  const d = pick(ds), right = d[0];
  const own = new Set([w.word, ...ds.map(x => x[0])].map(x => x.toLowerCase()));
  const pool = words.filter(x => x.id !== w.id).flatMap(x => (x.der || []).map(y => ({ w: y[0], pos: y[1] }))).filter(x => !own.has(x.w.toLowerCase()));
  const same = shuffle(pool.filter(x => x.pos === d[1])), rest = shuffle(pool.filter(x => x.pos !== d[1]));
  const opts = uniq([...same.slice(0, 20), ...rest].map(x => x.w)).slice(0, 3);
  return {
    type: 'choice', mode: 'der', tag: '派生語', wid: it.wid, key: null,
    prompt: `<div class="qlabel">「${esc(w.word)}」の派生語で、${esc(L(d[1]))}「${esc(d[2])}」にあたる語は?</div><div class="qword">${esc(w.word)}</div>`,
    opts: shuffle([right, ...opts]), ans: right, explain: explain(it) + `<div class="kvl">${ds.map(x => `<span>${esc(L(x[1]) || x[1])}</span><b>${esc(x[0])}</b><em>${esc(x[2])}</em>`).join('')}</div>`, after: right,
  };
}
function gramQ(s) {
  // 仕様: 文法テストは「節・句のはたらき(名詞・副詞・形容詞)」の問題だけを出す
  const T = s.tokens, tail = `<div class="exs">${sentHTML(s, false)}</div>`, cs = s.chunks.filter(c => !c.skip);
  const base = { type: 'choice', mode: 'gram', tag: '文法', wid: s.target.wordId, key: null };
  if (cs.length) {
    const c = pick(cs), n = { N: '名詞', Madv: '副詞', Madj: '形容詞' };
    return { ...base, prompt: `<div class="qlabel">ハイライトした節・句のはたらきは?</div><p class="qsent">${hl(s, c.from, c.to)}</p>`, ans: n[c.type], opts: shuffle(['名詞', '副詞', '形容詞']), explain: `<p>${esc(c.label)}</p>${tail}` };
  }
  const i = pick(T.map((t, k) => k).filter(k => T[k].pos !== 'punct' && !T[k].skip)), X = ['punct', 'rel', 'interj'];
  const opts = shuffle([T[i].pos, ...shuffle(Object.keys(M.pos).filter(k => ![...X, T[i].pos].includes(k))).slice(0, 3)]).map(L);
  return { ...base, prompt: `<div class="qlabel">ハイライトした語の品詞は?</div><p class="qsent">${hl(s, i, i)}</p>`, ans: L(T[i].pos), opts, explain: `<p>「${esc(T[i].t)}」は${esc(L(T[i].pos))}</p>${tail}` };
}
function orderQ(s) {
  const a = chips(s);
  return { type: 'order', mode: 'ord', tag: '語順', wid: s.target.wordId, key: null, prompt: `<div class="qlabel">日本語に合うように正しい順に並べよう</div><p class="qja big">${esc(s.ja)}</p>`, chips: a, solution: a.join(' '), explain: `<div class="exs">${sentHTML(s, false)}</div>`, after: s.text };
}
function flashQ(it) {
  return { type: 'flash', mode: 'flash', tag: 'カード', wid: it.wid, key: it.key, item: it };
}

// ---- 表示用HTML ----
function explain(it, s) {
  const ss = s ? [s] : sentsOf(it).slice(0, 1);
  return `<div class="exw"><div class="exw-h"><b>${esc(it.w.word)}</b><span class="ipa">${esc(it.w.ipa)}</span>${spk(it.w.word)}</div><div class="exw-m">${posTag(it.sn.pos)} ${esc(mean(it))}</div>${it.sn.note ? `<div class="note">${esc(it.sn.note)}</div>` : ''}</div>${ss.map(x => `<div class="exs">${sentHTML(x, true)}</div>`).join('')}`;
}
function introHTML(it) {
  const w = it.w, ss = sentsOf(it).slice(0, 2);
  return `<div class="intro"><div class="qword">${esc(w.word)}</div><div class="qsub">${esc(w.ipa)} ${spk(w.word)}</div>
  ${w.senses.map(sn => `<div class="sense-h">${posTag(sn.pos)} <b>${esc(sn.meaning.join('、'))}</b></div>`).join('')}
  ${w.ety ? `<div class="note">語源: ${esc(w.ety)}</div>` : ''}
  ${ss.map(x => `<div class="exs">${sentHTML(x, true)}</div>`).join('')}
  ${(w.synonyms || []).length ? `<div class="kvl"><span>類義語</span><b>${esc(w.synonyms.join(', '))}</b></div>` : ''}</div>`;
}
function flashFace(it, side) {
  const w = it.w, ss = sentsOf(it).slice(0, 1);
  const en = `<div class="qword">${esc(w.word)}</div><div class="qsub">${esc(w.ipa)}</div>`;
  const back = `${posTag(it.sn.pos)}<div class="qmean">${esc(mean(it))}</div>${it.sn.note ? `<div class="note">${esc(it.sn.note)}</div>` : ''}${ss.map(x => `<div class="exs">${sentHTML(x, true)}</div>`).join('')}${w.ety ? `<div class="note">語源: ${esc(w.ety)}</div>` : ''}`;
  if (cfg.flashSide === 'back') return side === 'front' ? `<div class="qmean">${esc(mean(it))}</div>${posTag(it.sn.pos)}` : `${en}${spk(w.word)}${ss.map(x => `<div class="exs">${sentHTML(x, true)}</div>`).join('')}`;
  return side === 'front' ? `${en}${spk(w.word)}` : back;
}
let CORE = {};
const coreBody = c => `<p>${esc(c.desc)}</p><div class="kvl">${c.uses.map(([ja, why, en, tr]) => `<span><b>${esc(ja)}</b></span><div>${esc(why)}<br><em>${esc(en)}</em> ${esc(tr)}</div>`).join('')}</div>`;
// 訳し方のイメージ: その語のコアと、語法に出てくる前置詞のコア
function coreHTML(w) {
  const own = CORE[w.word], used = new Set(w.senses.flatMap(n => n.collocations || []).join(' ').replace(/「[^」]*」/g, ' ').toLowerCase().match(/[a-z]+/g) || []);
  const preps = Object.keys(CORE).filter(k => k !== w.word && PREPS.includes(k) && used.has(k));
  if (!own && !preps.length) return '';
  return `<section class="dsec"><h4>訳し方のイメージ</h4>${own ? `<div class="sense-h"><b class="big">${esc(own.core)}</b></div>${coreBody(own)}` : ''}${preps.map(k => `<details class="exd"><summary>${esc(k)} 「${esc(CORE[k].core)}」</summary>${coreBody(CORE[k])}</details>`).join('')}</section>`;
}
const PREPS = ['about', 'around', 'on', 'at', 'in', 'to', 'for', 'of', 'from', 'with', 'by', 'over'];
function detailHTML(w) {
  const f = w.forms || {}, hv = w.senses.some(n => n.pos === 'v'), hn = w.senses.some(n => n.pos === 'n'), out = [];
  out.push(`<section class="dsec"><h4>意味・例文</h4>${w.senses.map(sn => `<div class="sense"><div class="sense-h">${posTag(sn.pos)} <b>${esc(sn.meaning.join('、'))}</b></div>${sn.note ? `<div class="note">${esc(sn.note)}</div>` : ''}${sn.collocations && sn.collocations.length ? `<ul class="colls">${sn.collocations.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}${sn.sentences.length ? `<details class="exd"><summary>例文を見る(${sn.sentences.length})</summary>${sn.sentences.map(id => S[id] ? sentHTML(S[id], true) : '').join('')}</details>` : ''}</div>`).join('')}</section>`);
  out.push(coreHTML(w));
  const kv = [];
  if (hv) { kv.push(['原形', w.word], ['3単現', f['3sg']], ['過去', f.past], ['過去分詞', f.pp + (f.pp2 ? ' / ' + f.pp2 : '')], ['-ing', f.ing]); }
  if (hn && f.plural) kv.push(['複数形', f.plural]);
  if (kv.length) out.push(`<section class="dsec"><h4>${hv ? '活用' : ''}${hv && hn ? '・' : ''}${hn ? '複数形' : ''}</h4><div class="kvl">${kv.filter(x => x[1]).map(([k, v]) => `<span>${esc(k)}</span><b>${esc(v)}</b>`).join('')}</div>${w.plnote ? `<div class="note">${esc(w.plnote)}</div>` : ''}</section>`);
  const rel = [];
  if ((w.synonyms || []).length) rel.push(['類義語', w.synonyms.map(x => wl(x)).join(' ')]);
  if ((w.ant || []).length) rel.push(['反意語', w.ant.map(x => wl(x)).join(' ')]);
  if ((w.confusable || []).length) rel.push(['紛らわしい語', w.confusable.map(x => wl(x)).join(' ')]);
  if (rel.length) out.push(`<section class="dsec"><h4>関連する語</h4><div class="kvl">${rel.map(([k, v]) => `<span>${k}</span><div class="wls">${v}</div>`).join('')}</div></section>`);
  if ((w.der || []).length) out.push(`<section class="dsec"><h4>品詞の変化</h4><div class="kvl">${w.der.map(d => `<span>${esc(L(d[1]) || d[1])}</span><div>${wl(d[0])} <em>${esc(d[2])}</em></div>`).join('')}</div></section>`);
  if (w.ety) out.push(`<section class="dsec"><h4>語源</h4><p>${esc(w.ety)}</p></section>`);
  return out.join('');
}

// ---- 語源・文法の画面 ----
function etyScreen(el, { acts, rerender }) {
  const reg = new Set(words.map(w => w.word));
  el.innerHTML = `<p class="muted">接頭辞・語根・接尾辞の意味を知ると、単語が覚えやすくなります。<span class="okc">緑色</span>の語は登録済みの単語です。</p><div class="searchbox">${icon('search', 18)}<input id="q" type="search" placeholder="検索(例: vis、見る、discuss)" data-act="q" data-on="input" autocomplete="off"></div><div id="ls"></div>`;
  const draw = () => {
    const k = el.querySelector('#q').value.trim().toLowerCase();
    const rs = E.roots.filter(r => !k || JSON.stringify(r).toLowerCase().includes(k)), ws = words.filter(w => w.ety && (!k || (w.word + w.ety).toLowerCase().includes(k)));
    el.querySelector('#ls').innerHTML = `<h3 class="h3">接頭辞・語根・接尾辞 <small>${rs.length}</small></h3>` + rs.map(r => `<div class="card pad"><div class="row-h"><b class="big">${esc(r.f)}</b><span class="badge">${esc(r.t)}</span></div><div>${esc(r.m)} <small class="muted">${esc(r.l)}</small></div><div class="kvl">${r.x.map(([w, g]) => `<span>${reg.has(w) ? wl(w) : esc(w)}</span><b>${esc(g || '')}</b>`).join('')}</div></div>`).join('') + `<h3 class="h3">登録語の語源の分解 <small>${ws.length}</small></h3>` + ws.map(w => `<div class="card pad"><a class="wl big" href="#/word/${w.id}">${esc(w.word)}</a><div class="muted">${esc(w.ety)}</div></div>`).join('');
  };
  acts({ q: draw }); draw();
}

function sentRows() {
  return Object.values(S).sort((a, b) => { const wa = byId.get(a.target.wordId), wb = byId.get(b.target.wordId); return ((wa && wa.no) || 1e9) - ((wb && wb.no) || 1e9) || a.id.localeCompare(b.id); }).map(s => { const w = byId.get(s.target.wordId); return { k: (s.text + ' ' + s.ja + ' ' + (w ? w.word : '')).toLowerCase(), html: `<div class="ex-t">${hl(s, s.target.tokenIndex, s.target.tokenIndex)} ${spk(s.text)}</div><div class="ex-j">${esc(s.ja)}</div>${w ? `<a class="wl s" href="#/word/${w.id}">${esc(w.word)}</a>` : ''}` }; });
}
export default {
  id: 'eng', name: '英単語', icon: '🇬🇧', lang: 'en-US', hue: 'blue', color: '#4a63f5',
  async load() {
    const [m, w, s, e, g, c] = await Promise.all(['meta', 'words', 'sentences', 'etymology', 'grammar', 'core'].map(n => fetchJSON(`eng/data/${n}.json`)));
    CORE = c; M = m; words = w; GR = g.sections; E = e; S = {}; s.forEach(x => S[x.id] = x);
    items = []; byId = new Map(); byWord = new Map();
    words.forEach(wd => {
      byId.set(wd.id, wd); byWord.set(wd.word.toLowerCase(), wd); (wd.alt || []).forEach(a => byWord.set(a.toLowerCase(), wd));
      wd._items = wd.senses.map((sn, i) => ({ key: wd.id + ':' + i, w: wd, sn, i, wid: wd.id }));
      items.push(...wd._items);
      wd._q = (wd.word + ' ' + (wd.alt || []).join(' ') + ' ' + wd.senses.map(n => n.meaning.join(' ') + ' ' + (n.collocations || []).join(' ')).join(' ') + ' ' + (wd.synonyms || []).join(' ') + ' ' + (wd.ety || '')).toLowerCase();
    });
    PROPER.clear(); s.forEach(x => x.tokens.forEach((t, i) => { if (i > 0 && t.pos === 'n' && /^[A-Z]/.test(t.t)) PROPER.add(t.t); }));
    ['Japan', 'Tokyo', 'Osaka', 'Nagoya', 'Brazil', 'Canada', 'India', 'Seoul', 'Paris', 'Monday', 'Parliament'].forEach(x => PROPER.add(x));
    // セクションを最小番号順に並べる
    const mn = {}; words.forEach(wd => { const n = wd.no || 1e9; mn[wd.section] = Math.min(mn[wd.section] ?? 1e9, n); });
    this.sections = M.sections.filter(c => c.id in mn).sort((a, b) => mn[a.id] - mn[b.id]);
    this.words = words; this.items = items; this.grammar = GR; this.M = M;
    return this;
  },
  words: [], items: [], sections: [], grammar: [],
  byId: id => byId.get(id), wid: w => w.id, numberOf: w => w.no || 0, sectionOf: w => w.section,
  sectionTitle(id) { return (M.sections.find(c => c.id === id) || {}).title || ''; },
  title: w => w.word, sub: w => w.ipa, gloss: w => w.senses[0].meaning.join('、'),
  glossFull: w => w.senses.map(n => n.meaning[0]).join(' / '),
  searchText: (w, deep) => deep ? (w._qd ||= w._q + ' ' + w.senses.flatMap(n => n.sentences.map(id => S[id] ? S[id].text + ' ' + S[id].ja : '')).join(' ').toLowerCase()) : w._q,
  speakText: w => w.word, sentencesOf: w => w.senses.flatMap(n => sentsOf({ sn: n })),
  mean, L,
  mode(id) { return this.modes.find(m => m.id === id); },
  modes: [
    { id: 'flash', label: 'カード学習', icon: 'cards', cat: 'learn', desc: 'めくって覚える。自己評価で復習日を調整', srs: true },
    { id: 'choice', label: '意味テスト', icon: 'check', cat: 'test', desc: '英→日・日→英の4択', srs: true },
    { id: 'spell', label: 'スペルテスト', icon: 'pen', cat: 'test', desc: '意味を見て英単語を入力', srs: true },
    { id: 'clc', label: '例文穴埋め(選択)', icon: 'list', cat: 'test', desc: '文中の空欄に入る形を選ぶ', srs: true, need: it => it.sn.sentences.length > 0 },
    { id: 'cls', label: '例文穴埋め(入力)', icon: 'edit', cat: 'test', desc: '文中の形で入力', srs: true, need: it => it.sn.sentences.length > 0 },
    { id: 'listen', label: '聞き取り(意味)', icon: 'ear', cat: 'audio', desc: '音声を聞いて意味を選ぶ', srs: true },
    { id: 'dict', label: 'ディクテーション', icon: 'ear', cat: 'audio', desc: '音声を聞いてつづりを入力', srs: true },
    { id: 'lsent', label: '例文リスニング', icon: 'speaker', cat: 'audio', desc: '英文を聞いて日本語を選ぶ', build: (its, n) => buildSent(its, n, 'lsent', () => true) },
    { id: 'clv', label: '例文穴埋め(音声)', icon: 'mic', cat: 'audio', desc: '選択肢なし。空欄の語を声で答える', srs: true, need: it => it.sn.sentences.length > 0 },
    { id: 'speak', label: '発音チェック', icon: 'mic', cat: 'audio', desc: '発音して認識できるか確認', srs: false },
    { id: 'read', label: '音読チェック', icon: 'mic', cat: 'audio', desc: '例文を音読して判定', build: (its, n) => buildSent(its, n, 'read', () => true) },
    { id: 'gram', label: '文法テスト', icon: 'book', cat: 'skill', desc: '品詞・句のはたらき・時制', build: (its, n) => buildSent(its, n, 'gram', s => s.chunks.some(c => !c.skip)) },
    { id: 'ord', label: '語順並べ替え', icon: 'shuffle', cat: 'skill', desc: '日本語に合う語順に並べる', build: (its, n) => buildSent(its, n, 'ord', s => !s.noOrder && chips(s).length >= 5) },
    { id: 'syn', label: '類義語・反意語', icon: 'link', cat: 'skill', desc: '意味の近い語・反対の語を選ぶ', need: it => (it.w.synonyms || []).length || (it.w.ant || []).length },
    { id: 'forms', label: '活用・複数形', icon: 'repeat', cat: 'skill', desc: '過去形・過去分詞・複数形などを入力', need: it => formKinds(it.w).length > 0 },
    { id: 'der', label: '派生語', icon: 'tree', cat: 'skill', desc: '品詞の変化(派生語)を選ぶ', need: it => (it.w.der || []).length > 0 },
  ],
  smart(it, level) {
    const has = it.sn.sentences.length > 0, typing = cfg.typing, listening = cfg.listening;
    if (level <= 0) return 'choiceEJ';
    if (level === 1) return pick(has ? ['choiceEJ', 'choiceJE', 'clc'] : ['choiceEJ', 'choiceJE']);
    if (level === 2) return pick([...(has ? ['clc'] : []), 'choiceJE', ...(typing ? ['spell'] : []), ...(typing && has ? ['cls'] : []), ...(listening ? ['listen'] : [])]);
    return pick([...(typing ? ['spell', 'dict'] : []), ...(typing && has ? ['cls'] : []), ...(listening ? ['listen'] : []), 'choiceJE'].filter(Boolean));
  },
  makeQ(mode, it) {
    switch (mode) {
      case 'choice': return choice(it); case 'choiceEJ': return choiceEJ(it); case 'choiceJE': return choiceJE(it);
      case 'spell': return spell(it); case 'clc': return cloze(it, true); case 'cls': return cloze(it, false);
      case 'listen': return listenWord(it); case 'dict': return dictation(it); case 'syn': return synQ(it);
      case 'forms': return formsQ(it); case 'der': return derQ(it); case 'speak': return speakQ(it); case 'clv': return clozeVoice(it); case 'flash': return flashQ(it);
    }
    return choice(it);
  },
  explain, introHTML, flashFace, detailHTML,
  extras: [
    { id: 'ety', label: '語源', icon: 'tree', desc: '接頭辞・語根・接尾辞', render: etyScreen },
    { id: 'sents', label: '例文一覧', icon: 'list', desc: '登録済みの英文と和訳', render: (el, h) => sentenceList(el, { ...h, rows: sentRows() }) },
  ],
};
function buildSent(its, n, mode, ok) {
  const seen = new Set(), pool = [];
  its.forEach(it => it.sn.sentences.forEach(id => { const s = S[id]; if (s && !seen.has(id) && ok(s)) { seen.add(id); pool.push(s); } }));
  const make = { lsent: listenSent, read: readQ, gram: gramQ, ord: orderQ }[mode];
  return shuffle(pool).slice(0, n).map(s => ({ mode, srs: false, wid: s.target.wordId, gen: () => make(s) }));
}
