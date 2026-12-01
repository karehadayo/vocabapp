// 古文単語デッキ
import { esc, shuffle, pick, uniq, fetchJSON } from '../util.js';
import { cfg } from '../store.js';
import { icon } from '../ui.js';

let words = [], items = [], byId = new Map(), GR = [];
const HD = ['未然', '連用', '終止', '連体', '已然', '命令'];
const CONJ = ['四段活用', '上一段活用', '上二段活用', '下一段活用', '下二段活用', 'カ変', 'サ変', 'ナ変', 'ラ変', 'ク活用', 'シク活用', 'ナリ活用', 'タリ活用'];
const spk = t => `<button class="spk" data-act="spk" data-t="${esc(t)}" aria-label="読み上げ">${icon('speaker', 18)}</button>`;
const posTag = it => `<span class="pos">${esc(it.w.pos)}${it.w.conj ? ' / ' + esc(it.w.conj) : ''}</span>`;
const others = it => items.filter(x => x.w.no !== it.w.no);
const hasKanji = w => /[\u4e00-\u9fff]/.test(w.w);
const wl = (w, label) => { const r = words.find(x => x.w === w); return r ? `<a class="wl" href="#/word/${r.no}">${esc(label ?? w)}</a>` : `<span class="wl dim">${esc(label ?? w)}</span>`; };

function explain(it, withEx = true) {
  const w = it.w;
  return `<div class="exw"><div class="exw-h"><b>${esc(w.w)}</b><span class="ipa">${esc(w.r)}</span>${spk(w.r)}</div><div class="exw-m">${posTag(it)} ${w.m.map(esc).join(' / ')}</div></div>${withEx ? `<div class="exs"><div class="ex"><div class="ex-t">${esc(w.ex.t)} ${spk(w.ex.t)}</div><div class="ex-j">${esc(w.ex.ja)}</div></div></div>` : ''}`;
}
const head = it => `<div class="qword">${esc(it.w.w)}</div><div class="qsub">${esc(it.w.r)} ${posTag(it)}</div>`;
const base = (it, mode, tag, extra) => ({ type: 'choice', mode, tag, wid: it.wid, key: it.key, ...extra });
function meanQ(it, dir = cfg.dir) {
  const w = it.w, ms = new Set(w.m);
  if (dir === 'ej' || dir === 'mix' && Math.random() < .5) {
    const a = pick(w.m), ds = uniq(shuffle(others(it).flatMap(x => x.w.m)).filter(m => !ms.has(m))).slice(0, 3);
    return base(it, 'choice', '古→現', { prompt: `<div class="qlabel">この古語の意味として正しいものは?</div>${head(it)}`, speak: w.r, replay: w.r, opts: shuffle([a, ...ds]), ans: a, explain: explain(it) });
  }
  const a = pick(w.m), bad = new Set([w.w, ...w.syn]);
  const ds = uniq(shuffle(others(it).filter(x => !bad.has(x.w.w) && !x.w.m.some(m => ms.has(m)))).map(x => x.w.w)).slice(0, 3);
  return base(it, 'choice', '現→古', { prompt: `<div class="qlabel">次の意味にあたる古語は?</div><div class="qmean">${esc(a)}</div><div class="qsub"><span class="pos">${esc(w.pos)}</span></div>`, opts: shuffle([w.w, ...ds]), ans: w.w, explain: explain(it), after: w.r });
}
function clozeQ(it) {
  const w = it.w, ms = new Set(w.m), bad = new Set([w.w, ...w.syn]);
  const ds = uniq(shuffle(others(it).filter(x => !bad.has(x.w.w) && !x.w.m.some(m => ms.has(m)))).map(x => x.w.w)).slice(0, 3);
  return base(it, 'clc', '穴埋め', { prompt: `<div class="qlabel">空欄に入る語は?(現代語訳をヒントに)</div><p class="qsent">${esc(w.ex.t.replace(w.ex.b, '＿＿＿'))}</p><p class="qja">${esc(w.ex.ja)}</p>`, opts: shuffle([w.w, ...ds]), ans: w.w, explain: explain(it), after: w.ex.t });
}
function giQ(it) {
  const w = it.w, a = w.m[0], ds = uniq(shuffle(others(it).map(x => x.w.m[0])).filter(m => m !== a && m !== w.gi)).slice(0, 2);
  return base(it, 'gi', '古今異義', { key: it.key, prompt: `<div class="qlabel">古文では主にどんな意味?</div>${head(it)}`, opts: shuffle([a, w.gi, ...ds]), ans: a, explain: `<p class="muted">現代語の「${esc(w.gi)}」とは意味が違います。</p>` + explain(it) });
}
function conjQ(it) {
  const w = it.w, g = w.pos === '動詞' ? CONJ.slice(0, 9) : CONJ.slice(9);
  return base(it, 'conj', '活用の種類', { key: null, prompt: `<div class="qlabel">この語の活用の種類は?</div>${head(it)}`, opts: shuffle(uniq([w.conj, ...shuffle(g.filter(c => c !== w.conj)).slice(0, 3)])), ans: w.conj, explain: explain(it, false) + tableHTML(w) });
}
function keiQ(it) {
  const w = it.w;
  return base(it, 'kei', '敬語', { key: null, prompt: `<div class="qlabel">この語の敬語の種類は?</div><div class="qword">${esc(w.w)}</div><div class="qsub">${esc(w.r)} ${esc(w.m[0])}</div>`, opts: ['尊敬語', '謙譲語', '丁寧語'], ans: w.kei, explain: explain(it) });
}
function readQ(it) {
  const w = it.w, ds = uniq(shuffle(others(it).map(x => x.w.r)).filter(r => r !== w.r)).slice(0, 3);
  return base(it, 'read', '読み', { key: it.key, prompt: `<div class="qlabel">この語の読み方は?</div><div class="qword">${esc(w.w)}</div><div class="qsub"><span class="pos">${esc(w.pos)}</span></div>`, opts: shuffle([w.r, ...ds]), ans: w.r, explain: explain(it), after: w.r });
}
function formQ(it) {
  const w = it.w; if (!w.tb || w.tb.length < 6) return meanQ(it);
  // 終止形は辞書形(見出し語)そのものなので出題しない
  const i = pick([0, 1, 3, 4, 5].filter(k => w.tb[k])), f = w.tb[i], alts = f.split('・');
  const clash = x => alts.includes(x) || x.split('・').some(y => alts.includes(y));
  const same = shuffle(uniq(w.tb.filter((x, k) => k !== i && x && !clash(x))));
  const rest = shuffle(uniq(others(it).filter(x => x.w.pos === w.pos && x.w.tb).flatMap(x => x.w.tb.filter(y => y && !clash(y)))));
  const opts = uniq([...same.slice(0, 3), ...rest]).slice(0, 3);
  return base(it, 'form', '活用形', { key: null, prompt: `<div class="qlabel">「${esc(w.w)}」(${esc(w.conj)})の<b>${HD[i]}形</b>は?</div><div class="qword">${esc(w.w)}</div><div class="qsub">${esc(w.r)} ${posTag(it)}</div>`, opts: shuffle([f, ...opts]), ans: f, explain: explain(it, false) + tableHTML(w) });
}
function listenQ(it) {
  const w = it.w, a = pick(w.m), ms = new Set(w.m), ds = uniq(shuffle(others(it).flatMap(x => x.w.m)).filter(m => !ms.has(m))).slice(0, 3);
  return base(it, 'listen', '聞き取り', { hide: true, prompt: `<div class="qlabel">読みを聞いて、意味を選ぼう</div>`, speak: w.r, replay: w.r, slow: true, opts: shuffle([a, ...ds]), ans: a, explain: explain(it) });
}
function recallQ(it) {
  const w = it.w;
  return { type: 'input', mode: 'recall', tag: '古語を入力', wid: it.wid, key: it.key, prompt: `<div class="qlabel">意味にあたる古語を、ひらがなで入力しよう</div><div class="qmean">${esc(w.m[0])}</div><div class="qsub"><span class="pos">${esc(w.pos)}</span></div>`, accept: uniq([w.r, w.w, ...w.r.split('・')]), placeholder: 'ひらがなで入力', hints: [{ label: 'ヒント(文字数)', html: `<span class="mono">${esc(w.r[0])} ${'_ '.repeat(Math.max(0, [...w.r].length - 1))}　(${[...w.r].length}文字)</span>` }, { label: '読みを聞く', speak: w.r }], explain: explain(it), after: w.r, typed: true, jp: true };
}
function flashQ(it) { return { type: 'flash', mode: 'flash', tag: 'カード', wid: it.wid, key: it.key, item: it }; }
function tableHTML(w) { return w.tb ? `<div class="tblwrap"><table class="tbl"><tr>${HD.map(h => `<th>${h}</th>`).join('')}</tr><tr>${w.tb.map(f => `<td>${esc(f)}</td>`).join('')}</tr></table></div>` : ''; }

function detailHTML(w) {
  const out = [];
  out.push(`<section class="dsec"><h4>意味</h4><div class="sense"><div class="sense-h"><span class="pos">${esc(w.pos)}${w.conj ? ' / ' + esc(w.conj) : ''}${w.kei ? ' / ' + esc(w.kei) : ''}</span></div><ul class="colls plain">${w.m.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div></section>`);
  out.push(`<section class="dsec"><h4>例文</h4><div class="ex"><div class="ex-t">${esc(w.ex.t)} ${spk(w.ex.t)}</div><div class="ex-j">${esc(w.ex.ja)}</div></div></section>`);
  if (w.tb) out.push(`<section class="dsec"><h4>活用表</h4>${tableHTML(w)}</section>`);
  if (w.img) out.push(`<section class="dsec"><h4>語のイメージ</h4><p>${esc(w.img)}</p></section>`);
  if (w.gi) out.push(`<section class="dsec"><h4>古今異義</h4><p>現代語の「${esc(w.gi)}」とは意味が違います。</p></section>`);
  const rel = []; if (w.syn.length) rel.push(['類義語', w.syn.map(x => wl(x)).join(' ')]); if (w.ant.length) rel.push(['反義語', w.ant.map(x => wl(x)).join(' ')]);
  if (rel.length) out.push(`<section class="dsec"><h4>関連する語</h4><div class="kvl">${rel.map(([k, v]) => `<span>${k}</span><div class="wls">${v}</div>`).join('')}</div></section>`);
  return out.join('');
}
function imgScreen(el, { acts }) {
  el.innerHTML = `<p class="muted">意味を丸暗記せず、語の「核になるイメージ」でつかむコーナーです。</p><div class="searchbox">${icon('search', 18)}<input id="q" type="search" placeholder="検索" data-act="q" data-on="input" autocomplete="off"></div><div id="ls"></div>`;
  const draw = () => { const k = el.querySelector('#q').value.trim().toLowerCase(); el.querySelector('#ls').innerHTML = words.filter(w => !k || JSON.stringify([w.w, w.r, w.img, w.m]).toLowerCase().includes(k)).map(w => `<div class="card pad"><div class="row-h"><a class="wl big" href="#/word/${w.no}">${esc(w.w)}</a><span class="muted">${esc(w.r)}</span></div><div>${esc(w.img)}</div><small class="muted">${w.m.map(esc).join(' / ')}</small></div>`).join('') || '<p class="muted">該当なし</p>'; };
  acts({ q: draw }); draw();
}

export default {
  id: 'kobun', name: '古文単語', icon: '📜', lang: 'ja-JP', hue: 'violet', color: '#7a5af8',
  async load() {
    const [ws, g] = await Promise.all(['words', 'grammar'].map(n => fetchJSON(`kobun/data/${n}.json`)));
    words = ws; GR = g.sections; items = []; byId = new Map();
    words.forEach(w => {
      byId.set(w.no, w); w.syn = w.syn || []; w.ant = w.ant || [];
      w._items = [{ key: 'k' + w.no, w, sn: w, i: 0, wid: w.no }]; items.push(...w._items);
      w._q = JSON.stringify([w.w, w.r, w.m, w.ex, w.img, w.syn, w.ant, w.pos, w.conj, w.kei]).toLowerCase();
    });
    this.words = words; this.items = items; this.grammar = GR;
    this.sections = [...new Set(words.map(w => w.pos))].map(p => ({ id: p, title: p }));
    return this;
  },
  words: [], items: [], sections: [], grammar: [],
  byId: id => byId.get(+id), wid: w => w.no, numberOf: w => w.no, sectionOf: w => w.pos, sectionTitle: id => id,
  title: w => w.w, sub: w => w.r, gloss: w => w.m.join('、'), glossFull: w => w.m.join(' / '),
  searchText: w => w._q, speakText: w => w.r, sentencesOf: w => [{ text: w.ex.t, ja: w.ex.ja }],
  mean: it => it.w.m.join('、'), L: k => k,
  mode(id) { return this.modes.find(m => m.id === id); },
  modes: [
    { id: 'flash', label: 'カード学習', icon: 'cards', cat: 'learn', desc: 'めくって覚える。自己評価で復習日を調整', srs: true },
    { id: 'choice', label: '意味テスト', icon: 'check', cat: 'test', desc: '古文→現代語・現代語→古文', srs: true },
    { id: 'clc', label: '例文穴埋め', icon: 'list', cat: 'test', desc: '空欄に入る古語を選ぶ', srs: true },
    { id: 'recall', label: '古語を入力', icon: 'pen', cat: 'test', desc: '意味を見て古語をひらがなで入力', srs: true },
    { id: 'read', label: '読みテスト', icon: 'eye', cat: 'test', desc: '漢字の読みを選ぶ', srs: true, need: it => hasKanji(it.w) },
    { id: 'listen', label: '聞き取り(意味)', icon: 'ear', cat: 'audio', desc: '読みを聞いて意味を選ぶ', srs: true },
    { id: 'gi', label: '古今異義語', icon: 'zap', cat: 'skill', desc: '現代語と意味が違う語', srs: true, need: it => it.w.gi },
    { id: 'conj', label: '活用の種類', icon: 'book', cat: 'skill', desc: '動詞・形容詞の活用の種類', need: it => it.w.conj },
    { id: 'form', label: '活用形', icon: 'repeat', cat: 'skill', desc: '未然・連用…の形を答える', need: it => it.w.tb },
    { id: 'kei', label: '敬語の種類', icon: 'star', cat: 'skill', desc: '尊敬語・謙譲語・丁寧語', need: it => it.w.kei },
  ],
  smart(it, level) {
    const typing = cfg.typing, listening = cfg.listening;
    if (level <= 0) return 'choiceEJ';
    if (level === 1) return pick(['choiceEJ', 'choiceJE', 'clc']);
    if (level === 2) return pick(['clc', 'choiceJE', ...(typing ? ['recall'] : []), ...(listening ? ['listen'] : []), ...(hasKanji(it.w) ? ['read'] : [])]);
    return pick([...(typing ? ['recall'] : []), 'clc', 'choiceJE', ...(it.w.gi ? ['gi'] : []), ...(listening ? ['listen'] : [])]);
  },
  makeQ(mode, it) {
    switch (mode) {
      case 'choice': return meanQ(it); case 'choiceEJ': return meanQ(it, 'ej'); case 'choiceJE': return meanQ(it, 'je');
      case 'clc': return clozeQ(it); case 'gi': return giQ(it); case 'conj': return conjQ(it); case 'kei': return keiQ(it);
      case 'read': return readQ(it); case 'form': return formQ(it); case 'listen': return listenQ(it); case 'recall': return recallQ(it); case 'flash': return flashQ(it);
    }
    return meanQ(it);
  },
  explain, detailHTML,
  introHTML(it) { const w = it.w; return `<div class="intro"><div class="qword">${esc(w.w)}</div><div class="qsub">${esc(w.r)} ${posTag(it)} ${spk(w.r)}</div><div class="sense-h"><b>${w.m.map(esc).join(' / ')}</b></div>${w.img ? `<div class="note">イメージ: ${esc(w.img)}</div>` : ''}<div class="exs"><div class="ex"><div class="ex-t">${esc(w.ex.t)} ${spk(w.ex.t)}</div><div class="ex-j">${esc(w.ex.ja)}</div></div></div>${w.tb ? tableHTML(w) : ''}</div>`; },
  flashFace(it, side) {
    const w = it.w, front = `<div class="qword">${esc(w.w)}</div><div class="qsub">${esc(w.r)}</div>${spk(w.r)}`, back = `${posTag(it)}<div class="qmean">${w.m.map(esc).join('<br>')}</div>${w.img ? `<div class="note">イメージ: ${esc(w.img)}</div>` : ''}<div class="exs"><div class="ex"><div class="ex-t">${esc(w.ex.t)} ${spk(w.ex.t)}</div><div class="ex-j">${esc(w.ex.ja)}</div></div></div>`;
    if (cfg.flashSide === 'back') return side === 'front' ? `<div class="qmean">${w.m.map(esc).join('<br>')}</div>${posTag(it)}` : `${front}<div class="exs"><div class="ex"><div class="ex-t">${esc(w.ex.t)}</div><div class="ex-j">${esc(w.ex.ja)}</div></div></div>`;
    return side === 'front' ? front : back;
  },
  extras: [{ id: 'img', label: '語のイメージ', icon: 'tree', desc: '核になるイメージでつかむ', render: imgScreen }],
};
