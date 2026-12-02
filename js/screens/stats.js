// 記録タブ: 学習の統計とグラフ
import { esc, fmtDur, fmtNum, pct, dayStart, dayKey, DAY, keyToDate } from '../util.js';
import { load } from '../store.js';
import * as stats from '../stats.js';
import * as lib from '../lib.js';
import { icon, ring, stackBar, acts } from '../ui.js';
import { LV, accuracy } from '../srs.js';
import { srsMap } from '../store.js';

let range = 14;
const MODE_NAMES = { choice: '意味テスト', spell: 'スペル', clc: '穴埋め(選択)', cls: '穴埋め(入力)', listen: '聞き取り', dict: 'ディクテーション', lsent: '例文リスニング', speak: '発音', clv: '穴埋め(音声)', read: '音読', gram: '文法', ord: '語順', syn: '類義語・反意語', forms: '活用・複数形', der: '派生語', flash: 'カード', gi: '古今異義', conj: '活用の種類', form: '活用形', kei: '敬語', recall: '古語入力' };

function barChart(h, vals, { color = 'var(--ac)', color2 = 'var(--ok)', labelEvery = 1 } = {}) {
  const W = 320, H = 130, pad = 18, bw = W / h.length, max = Math.max(5, ...h.map(x => x.q));
  const bars = h.map((x, i) => {
    const hq = x.q / max * (H - pad - 6), hc = x.c / max * (H - pad - 6), xx = i * bw + bw * .18, w = bw * .64;
    const d = keyToDate(x.k);
    return `<g><rect x="${xx}" y="${H - pad - hq}" width="${w}" height="${Math.max(hq, x.q ? 2 : 0)}" rx="3" fill="${color}" opacity=".35"/><rect x="${xx}" y="${H - pad - hc}" width="${w}" height="${Math.max(hc, x.c ? 2 : 0)}" rx="3" fill="${color2}"/>${i % labelEvery === 0 ? `<text x="${xx + w / 2}" y="${H - 4}" text-anchor="middle" class="axl">${d.getMonth() + 1}/${d.getDate()}</text>` : ''}${x.q ? `<title>${d.getMonth() + 1}/${d.getDate()} ${x.q}問(正解${x.c})</title>` : ''}</g>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="日別の解答数">${bars}<line x1="0" x2="${W}" y1="${H - pad}" y2="${H - pad}" stroke="var(--bd)"/></svg>`;
}
function heatmap() {
  const weeks = 15, h = stats.history(weeks * 7 + 7), today = dayStart(), dow = new Date(today - 4 * 36e5).getDay();
  const cells = []; const start = today - ((weeks - 1) * 7 + dow) * DAY;
  const map = {}; h.forEach(x => map[x.k] = x.q);
  const max = Math.max(10, ...Object.values(map));
  let html = ''; const cs = 14, gap = 3;
  for (let c = 0; c < weeks; c++) for (let r = 0; r < 7; r++) {
    const t = start + (c * 7 + r) * DAY; if (t > today) continue;
    const key = dayKey(t);
    const q = map[key] || 0, lv = q === 0 ? 0 : Math.min(4, Math.ceil(q / max * 4));
    html += `<rect x="${c * (cs + gap)}" y="${r * (cs + gap)}" width="${cs}" height="${cs}" rx="3" class="hm h${lv}"><title>${key} ${q}問</title></rect>`;
  }
  return `<svg viewBox="0 0 ${weeks * (cs + gap)} ${7 * (cs + gap)}" class="heat" role="img" aria-label="学習カレンダー">${html}</svg>`;
}
export function mount({ d, decks, view, setTop }) {
  setTop({ title: '記録', deck: true });
  const draw = () => {
    const tt = stats.totals(), st = stats.streak(), li = stats.levelInfo(tt.xp), sm = lib.summary(d), Pm = srsMap(d.id);
    const h = stats.history(range), wk = stats.history(7), wq = wk.reduce((a, x) => a + x.q, 0), wc = wk.reduce((a, x) => a + x.c, 0);
    const mst = load('mst', {})[d.id] || {};
    const modes = Object.entries(mst).filter(([, v]) => v[0] > 0).sort((a, b) => b[1][0] - a[1][0]);
    const weak = lib.weakItems(d).slice(0, 8);
    const secs = d.sections.map(s => { const ws = d.words.filter(w => d.sectionOf(w) === s.id), lv = [0, 0, 0, 0]; ws.forEach(w => lv[lib.wordLevel(d, w, Pm)]++); return { s, n: ws.length, lv }; }).filter(x => x.n);
    const fc = sm.forecast, fmax = Math.max(5, ...fc);
    const m = stats.meta(), ach = stats.ACH;
    view.innerHTML = `
    <div class="grid2">
      <div class="card pad statc"><small class="muted">連続学習</small><b>${icon('flame', 22, st.cur ? 'flame' : '')} ${st.cur}日</b><small class="muted">最長 ${st.best}日</small></div>
      <div class="card pad statc"><small class="muted">レベル</small><b>Lv.${li.n}</b><div class="bar"><i style="width:${li.pct}%"></i></div><small class="muted">${fmtNum(li.xp)} XP</small></div>
      <div class="card pad statc"><small class="muted">累計の解答数</small><b>${fmtNum(tt.q)}問</b><small class="muted">正答率 ${pct(tt.c, tt.q)}%</small></div>
      <div class="card pad statc"><small class="muted">学習時間・日数</small><b>${fmtDur(tt.ms)}</b><small class="muted">${tt.days}日学習</small></div>
    </div>
    <h3 class="h3">日々の学習 <span class="seg inline">${[7, 14, 30].map(n => `<button class="${range === n ? 'on' : ''}" data-act="range" data-v="${n}">${n}日</button>`).join('')}</span></h3>
    <div class="card pad">${barChart(h, null, { labelEvery: range > 14 ? 5 : range > 7 ? 2 : 1 })}<div class="legend"><span><i style="background:var(--ac);opacity:.35"></i>解答</span><span><i style="background:var(--ok)"></i>正解</span><span class="grow"></span><span class="muted">直近7日 ${wq}問 / 正答率 ${pct(wc, wq)}%</span></div></div>
    <h3 class="h3">学習カレンダー</h3><div class="card pad">${heatmap()}</div>
    <h3 class="h3">${esc(d.name)}の習熟度</h3>
    <div class="card pad">${stackBar([{ v: sm.lv[3], c: 'var(--ok)', l: '習得' }, { v: sm.lv[2], c: 'var(--ac)', l: '復習中' }, { v: sm.lv[1], c: 'var(--warn)', l: '学習中' }, { v: sm.lv[0], c: 'var(--bd2)', l: '未学習' }])}
      <div class="legend">${[3, 2, 1, 0].map(i => `<span><i style="background:${['var(--bd2)', 'var(--warn)', 'var(--ac)', 'var(--ok)'][i]}"></i>${LV[i].name} <b>${sm.lv[i]}</b></span>`).join('')}</div>
      <div class="muted s">習得 = 間隔21日以上で、安定して正解できる語。全${sm.words}語中 ${pct(sm.lv[3], sm.words)}% が習得済みです。</div></div>
    <h3 class="h3">これからの復習予定</h3>
    <div class="card pad"><div class="fcast">${fc.map((n, i) => `<div class="fc"><span class="fcb"><i style="height:${n / fmax * 100}%"></i></span><b>${n}</b><small>${i === 0 ? '今日' : i === 1 ? '明日' : (new Date(dayStart() + i * DAY - 4 * 36e5).getMonth() + 1) + '/' + new Date(dayStart() + i * DAY - 4 * 36e5).getDate()}</small></div>`).join('')}</div></div>
    ${secs.length > 1 ? `<h3 class="h3">セクション別</h3><div class="card pad secs">${secs.map(x => `<div class="secrow"><div class="row-h"><b>${esc(x.s.title)}</b><span class="grow"></span><span class="muted s">${x.lv[3]}/${x.n}</span></div>${stackBar([{ v: x.lv[3], c: 'var(--ok)', l: '習得' }, { v: x.lv[2], c: 'var(--ac)', l: '復習中' }, { v: x.lv[1], c: 'var(--warn)', l: '学習中' }, { v: x.lv[0], c: 'var(--bd2)', l: '未学習' }])}</div>`).join('')}</div>` : ''}
    ${modes.length ? `<h3 class="h3">形式別の正答率</h3><div class="card pad">${modes.map(([k, v]) => `<div class="mrate"><span class="grow">${esc(MODE_NAMES[k] || k)}</span><span class="muted s">${v[0]}問</span><div class="bar sm"><i style="width:${pct(v[1], v[0])}%"></i></div><b>${pct(v[1], v[0])}%</b></div>`).join('')}</div>` : ''}
    ${weak.length ? `<h3 class="h3">苦手な単語 <small>${sm.weak}</small></h3><div class="card list">${weak.map(it => { const r = Pm[it.key]; return `<a class="row" href="#/word/${esc(it.wid)}"><span class="grow"><b>${esc(d.title(it.w))}</b> <small class="muted">${esc(d.sub(it.w))}</small><div class="muted s">${esc(d.gloss(it.w))}</div></span><span class="badge ng">×${r.wrong}</span></a>`; }).join('')}</div>` : ''}
    <h3 class="h3">実績 <small>${Object.keys(m.ach).length}/${ach.length}</small></h3>
    <div class="achgrid">${ach.map(a => `<div class="ach ${m.ach[a.id] ? 'got' : ''}" title="${esc(a.desc)}"><span class="aci">${m.ach[a.id] ? a.ic : icon('lock', 20)}</span><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></div>`).join('')}</div>`;
  };
  acts({ range: t => { range = +t.dataset.v; draw(); } });
  draw();
}
