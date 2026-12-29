// 設定画面(表示・学習・音・データ)
import { esc, download, readFile, fmtNum } from '../util.js';
import { cfg, set, exportAll, importAll, restoreSnapshot, hasSnapshot, resetDeck, resetAll, storageInfo, VERSION, load, save, srsMap, igns, favs, notes } from '../store.js';
import { LV, gradeId } from '../grade.js';
import { speak, voiceList, hasTTS, canRecognize } from '../audio.js';
import { icon, acts, toast, confirmDlg, dialog, sheet, alertDlg } from '../ui.js';
import * as stats from '../stats.js';
import * as cloud from '../cloud.js';
import { showPatchNotes } from '../patchnotes.js';

const seg = (k, opts, num = false) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button class="${String(cfg[k]) === String(v) ? 'on' : ''}" data-act="set" data-k="${k}" data-v="${v}" ${num ? 'data-n="1"' : ''}>${l}</button>`).join('')}</div>`;
const tog = (k, label, sub = '') => `<label class="swrow"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" class="sw" data-act="tog" data-on="change" data-k="${k}" ${cfg[k] ? 'checked' : ''}></label>`;
const rng = (k, label, min, max, step) => `<label class="rngrow"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${cfg[k]}" data-act="rng" data-on="input" data-k="${k}"><output>${cfg[k]}</output></label>`;
const ACC = [['blue', '#4a63f5'], ['violet', '#7a5af8'], ['teal', '#0f9d8a'], ['rose', '#e0457b'], ['orange', '#e8780a']];


const fmtT = t => t ? new Date(t).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'まだ';
function accountHTML() {
  const c = cloud.state(), dev = `<div class="muted s">学習記録は、ログインしていなくてもこの端末に自動で保存されます(通信できなくても使えます)。</div>`;
  if (!c.enabled) return `<h3 class="h3">アカウント</h3><div class="card pad sgroup">${dev}<div class="muted s">${c.configError ? `<span style="color:var(--ng)">${esc(c.configError)}</span>` : 'ログイン・端末間の同期は、まだ設定されていません(READMEの「ログイン機能のセットアップ」を参照)。'}</div></div>`;
  if (c.status === 'loading') return `<h3 class="h3">アカウント</h3><div class="card pad sgroup"><div class="muted s">接続中…</div>${dev}</div>`;
  if (c.status === 'offline') return `<h3 class="h3">アカウント</h3><div class="card pad sgroup"><div class="muted s">オフラインのためログイン機能を読み込めませんでした。通信できるようになると利用できます。</div>${dev}</div>`;
  if (!c.user) return `<h3 class="h3">アカウント</h3><div class="card pad sgroup">
    <div class="muted s">ログインすると、学習の進み具合をクラウドに保存して、スマホ・PCなど複数の端末で引き継げます。</div>
    <button class="btn pri blk" data-act="ac-login">${icon('lock', 18)} IDでログイン</button>
    <button class="btn sec blk" data-act="ac-signup">新しくアカウントを作る</button>
    <button class="btn sec blk" data-act="ac-google">Googleでログイン</button>
    ${dev}</div>`;
  const st = c.busy ? '同期中…' : c.dirty ? '未送信の変更あり(通信できると自動で送信)' : `最終同期: ${fmtT(c.last)}`;
  return `<h3 class="h3">アカウント</h3><div class="card pad sgroup">
    <div class="acct-who"><span class="dot${c.busy ? ' off' : ''}"></span><span>${esc(c.user.name)}</span><span class="muted s">${c.user.google ? 'Google' : 'ID'}</span></div>
    <div class="muted s">${st}${c.error ? `<br><span style="color:var(--ng)">${esc(c.error)}</span>` : ''}</div>
    <button class="btn sec blk" data-act="ac-sync" ${c.busy ? 'disabled' : ''}>${icon('repeat', 18)} 今すぐ同期</button>
    <button class="btn sec blk" data-act="ac-more">同期の詳細・アカウント管理</button>
    <button class="btn gh blk" data-act="ac-logout">ログアウト</button>
    ${dev}</div>`;
}

export function mount({ d, decks, view, setTop, host }) {
  setTop({ title: '設定' });
  const draw = () => {
    const vs = hasTTS ? voiceList('en') : [], sz = storageInfo();
    view.innerHTML = `
    ${accountHTML()}
    <h3 class="h3">表示</h3><div class="card pad sgroup">
      <div class="srow"><span>テーマ</span>${seg('theme', [['auto', '自動'], ['light', 'ライト'], ['dark', 'ダーク']])}</div>
      <div class="srow inline"><span>アクセント</span><div class="swatches">${ACC.map(([k, c]) => `<button class="swatch${cfg.accent === k ? ' on' : ''}" style="background:${c}" data-act="set" data-k="accent" data-v="${k}" aria-label="${k}"></button>`).join('')}</div></div>
      <div class="srow"><span>文字サイズ</span>${seg('fs', [[.9, '小'], [1, '標準'], [1.12, '大'], [1.25, '特大']], true)}</div></div>
    <h3 class="h3">学習</h3><div class="card pad sgroup">
      <div class="srow"><span>1日の目標(問題数)</span>${seg('goal', [[10, '10'], [20, '20'], [30, '30'], [50, '50'], [100, '100']], true)}</div>
      <div class="srow"><span>1日の新しい単語</span>${seg('newPerDay', [[5, '5'], [10, '10'], [15, '15'], [20, '20'], [30, '30']], true)}</div>
      <div class="srow"><span>定着テストの曜日</span>${seg('ckDay', [[1, '月'], [2, '火'], [3, '水'], [4, '木'], [5, '金'], [6, '土'], [0, '日']], true)}</div>
      <div class="srow"><span>1回の問題数</span>${seg('len', [[5, '5'], [10, '10'], [20, '20'], [30, '30'], [50, '50']], true)}</div>
      <div class="srow"><span>新しい単語の順番</span>${seg('order', [['no', '番号順'], ['random', 'ランダム']])}</div>
      <div class="srow"><span>意味テストの方向</span>${seg('dir', [['ej', d.id === 'eng' ? '英→日' : '古→現'], ['je', d.id === 'eng' ? '日→英' : '現→古'], ['mix', 'ミックス']])}</div>
      <div class="srow"><span>カード学習の表面</span>${seg('flashSide', [['front', d.id === 'eng' ? '英語から' : '古語から'], ['back', '意味から']])}</div>
      ${tog('typing', '入力問題を出す', 'スペル・ディクテーションなど(スマホでは入力が大変なときはオフ)')}
      ${d.tts === false ? '' : tog('listening', '聞き取り問題を出す')}
      ${tog('retry', '間違えた問題をもう一度出す')}
      ${tog('hints', 'ヒントボタンを表示')}
      ${tog('confirm', '選択式は「タップ→決定」で答える', 'オフ: タップした時点で解答')}
      ${tog('autoNext', '正解したら自動で次へ進む')}
      ${cfg.autoNext ? rng('nextDelay', '自動で進むまでの時間(秒)', 0.5, 4, 0.5) : ''}
      <div class="srow"><span>模擬テストの問題数</span>${seg('exam', [[10, '10'], [20, '20'], [30, '30'], [50, '50']], true)}</div>
    </div>
    <h3 class="h3">音・振動</h3><div class="card pad sgroup">
      ${rng('sfx', '効果音の音量', 0, 1, 0.1)}${rng('tts', '読み上げの音量', 0, 1, 0.1)}${rng('rate', '読み上げの速さ', 0.5, 1.3, 0.05)}
      ${tog('autoSpeak', '自動で読み上げる', '出題時・解答後に発音を再生')}
      ${tog('haptic', '振動フィードバック', '対応する端末のみ')}
      ${d.id === 'eng' || true ? `<div class="srow"><span>英語の発音</span>${seg('accentEn', [['us', 'アメリカ'], ['uk', 'イギリス']])}</div>` : ''}
      ${vs.length ? `<label class="srow col"><span>英語の音声</span><select data-act="voice" data-on="change"><option value="">自動(おすすめ)</option>${vs.map(v => `<option value="${esc(v.voiceURI)}" ${cfg.voice === v.voiceURI ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select></label>` : ''}
      <div class="foot-row"><button class="btn sec sm" data-act="test-voice">${icon('speaker', 16)} 発音をテスト</button></div>
      <div class="muted s">${hasTTS ? '' : '⚠ この端末は読み上げに対応していません。'}${canRecognize ? '' : '発音チェックは自己評価モードになります(この端末では音声認識が使えません)。'}</div>
    </div>
    <h3 class="h3">データ</h3><div class="card pad sgroup">
      <div class="muted s">学習記録はこの端末のブラウザに保存されます。機種変更・ブラウザの履歴削除に備えて、ときどきバックアップしてください。</div>
      <button class="btn sec blk" data-act="bk-export">${icon('download', 18)} バックアップを保存(ファイル)</button>
      <button class="btn sec blk" data-act="bk-copy">${icon('link', 18)} バックアップをコピー(テキスト)</button>
      <button class="btn sec blk" data-act="bk-import">${icon('upload', 18)} バックアップから復元</button>
      <button class="btn sec blk" data-act="bk-csv">${icon('list', 18)} 学習状況をCSVで書き出し(${esc(d.name)})</button>
      ${hasSnapshot() ? `<button class="btn gh blk" data-act="bk-undo">${icon('undo', 18)} 直前の状態に戻す</button>` : ''}
      <div class="muted s">最後のバックアップ: ${stats.meta().lastBackup ? new Date(stats.meta().lastBackup).toLocaleString('ja-JP') : 'まだありません'} ／ 保存容量 約${fmtNum(Math.round(sz / 1024))}KB</div>
      <input type="file" id="fimp" accept=".json,application/json" hidden data-act="bk-file" data-on="change">
    </div>
    <h3 class="h3">リセット</h3><div class="card pad sgroup">
      <button class="btn dng-o blk" data-act="reset-deck">${esc(d.name)}の学習記録をリセット</button>
      <button class="btn dng-o blk" data-act="reset-all">すべてのデータを初期化</button>
      <div class="muted s">リセット直後は「直前の状態に戻す」で元に戻せます。</div>
    </div>
    <h3 class="h3">このアプリ</h3><div class="card pad sgroup">
      <div class="srow inline"><span>バージョン</span><b>${esc(VERSION)}</b></div>
      <div class="srow inline"><span>収録語数</span><span class="muted">${decks.map(x => `${esc(x.name)} ${fmtNum(x.words.length)}語`).join(' / ')}</span></div>
      <button class="btn sec blk" data-act="patchnotes">${icon('info', 18)} パッチノート</button>
      <button class="btn sec blk" data-act="check-update">アップデートを確認</button>
      <button class="btn sec blk" data-act="shortcuts">${icon('info', 18)} キーボードショートカット</button>
    </div>`;
  };
  const rerender = () => { const y = scrollY; draw(); scrollTo(0, y); };
  cloud.subscribe(() => { if (location.hash.startsWith('#/settings') && !document.querySelector('.sheet-wrap, .dlg-wrap')) rerender(); });
  acts({
    set: t => { let v = t.dataset.v; if (t.dataset.n) v = +v; set(t.dataset.k, v); host.applyTheme(); rerender(); },
    tog: t => { set(t.dataset.k, t.checked); if (t.dataset.k === 'autoNext') rerender(); },
    rng: t => { const v = +t.value; set(t.dataset.k, v); t.parentElement.querySelector('output').textContent = v; },
    voice: t => { set('voice', t.value); speak('Hello, nice to meet you.'); },
    'test-voice': () => speak('The quick brown fox jumps over the lazy dog.'),
    'ac-login': () => authSheet('login'),
    'ac-signup': () => authSheet('signup'),
    'ac-google': async () => { try { if (await cloud.google(cloud.state().remember)) toast('ログインしました', { kind: 'ok' }); } catch (e) { toast(e.message, { kind: 'ng', ms: 4500 }); } },
    'ac-sync': () => cloud.syncNow({ manual: true }),
    'ac-logout': async () => { if (!await confirmDlg('ログアウト', 'この端末の学習記録はそのまま残ります。', 'ログアウト')) return; try { await cloud.logout(); toast('ログアウトしました'); } catch (e) { toast(e.message, { kind: 'ng' }); } },
    'ac-more': () => sheet(`<div class="sgroup">
      <div class="muted s">ふだんは自動で同期されます(両方の記録を統合)。うまく合わないときだけ、下の操作を使ってください。</div>
      <button class="btn sec blk" data-m="down">クラウドの記録で、この端末を置き換える</button>
      <button class="btn sec blk" data-m="up">この端末の記録で、クラウドを置き換える</button>
      <button class="btn dng-o blk" data-m="del">アカウントを削除する</button>
      <div class="muted s">置き換えた直後は、設定の「直前の状態に戻す」で端末側を元に戻せます。ログインIDのアカウントは、パスワードを忘れると復旧できません。</div></div>`, {
      title: '同期の詳細', onMount: sh => sh.body.addEventListener('click', async e => {
        const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m;
        if (m === 'down') { if (!await confirmDlg('この端末を置き換える', '端末の学習記録を、クラウドの内容に置き換えます。', '置き換える', true)) return; sh.close(); cloud.forceDownload(); }
        else if (m === 'up') { if (!await confirmDlg('クラウドを置き換える', 'クラウドの学習記録を、この端末の内容に置き換えます。他の端末の記録は上書きされます。', '置き換える', true)) return; sh.close(); cloud.forceUpload(); }
        else if (m === 'del') { if (!await confirmDlg('アカウントを削除', 'アカウントとクラウドの学習記録を完全に削除します。この端末の記録は残ります。', '削除する', true)) return; sh.close(); cloud.deleteAccount(); }
      }),
    }),
    'bk-export': async () => {
      const json = JSON.stringify(exportAll()), name = `vocab-hub-${new Date().toISOString().slice(0, 10)}.json`;
      try { const f = new File([json], name, { type: 'application/json' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: '単語アプリのバックアップ' }); markBackup(); rerender(); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      download(name, json); markBackup(); toast('バックアップを保存しました', { kind: 'ok' }); rerender();
    },
    'bk-copy': async () => { try { await navigator.clipboard.writeText(JSON.stringify(exportAll())); markBackup(); toast('コピーしました。メモアプリなどに貼り付けて保管してください', { kind: 'ok', ms: 3500 }); rerender(); } catch (e) { sheet(`<p class="muted">コピーできなかったため、下のテキストを手動でコピーしてください。</p><textarea class="ta" rows="8" readonly>${esc(JSON.stringify(exportAll()))}</textarea>`, { title: 'バックアップ' }); } },
    'bk-import': async () => {
      const r = await dialog({ title: '復元の方法', body: '<p>ファイルから復元するか、コピーしたテキストを貼り付けて復元できます。</p>', actions: [{ label: 'キャンセル', value: null }, { label: 'テキストを貼り付け', value: 'paste' }, { label: 'ファイルを選ぶ', kind: 'pri', value: 'file' }], dismiss: null });
      if (r === 'file') view.querySelector('#fimp').click();
      else if (r === 'paste') sheet(`<textarea id="pt" class="ta" rows="8" placeholder="バックアップのテキストを貼り付け"></textarea><button class="btn pri lg blk" id="pgo">取り込む</button>`, { title: 'テキストから復元', onMount: sh => { sh.body.querySelector('#pgo').onclick = () => { sh.close(); doImport(sh.body.querySelector('#pt').value); }; } });
    },
    'bk-file': async t => { const f = t.files[0]; t.value = ''; if (f) doImport(await readFile(f)); },
    'bk-csv': () => {
      const Pm = srsMap(d.id), I = igns(d.id), q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"', rows = [['番号', '単語', '読み/発音', '意味', 'セクション', '状態', '次回復習日', '出題回数', '正解数', '正答率(%)', '間違い回数', 'お気に入り', 'メモ'].map(q).join(',')];
      const nt = notes(d.id), F = favs(d.id);
      [...d.items].sort((a, b) => (d.numberOf(a.w) || 1e9) - (d.numberOf(b.w) || 1e9) || a.i - b.i).forEach(it => { const r = Pm[it.key], lv = I.has(it.wid) ? '除外' : LV[gradeId(d, it.wid)].label; rows.push([d.numberOf(it.w) || '', d.title(it.w), d.sub(it.w), d.mean(it), d.sectionTitle(d.sectionOf(it.w)), lv, r ? new Date(r.due).toLocaleDateString('ja-JP') : '', r ? r.t || 0 : 0, r ? r.c || 0 : 0, r && r.t ? Math.round((r.c || 0) / r.t * 100) : '', r ? r.wrong || 0 : 0, F.has(it.wid) ? '★' : '', nt[it.wid] || ''].map(q).join(',')); });
      download(`vocab-${d.id}-progress-${new Date().toISOString().slice(0, 10)}.csv`, '\ufeff' + rows.join('\r\n'), 'text/csv;charset=utf-8'); toast('CSVを書き出しました', { kind: 'ok' });
    },
    'bk-undo': async () => { if (!await confirmDlg('直前の状態に戻す', '最後の「復元」や「リセット」の前の状態に戻します。', '戻す')) return; try { restoreSnapshot(); host.applyTheme(); toast('元に戻しました', { kind: 'ok' }); rerender(); } catch (e) { toast(e.message, { kind: 'ng' }); } },
    'reset-deck': async () => { if (!await confirmDlg(`${d.name}の学習記録をリセット`, '習熟度・間違いの記録を消します。お気に入りとメモは残ります。', 'リセット', true)) return; resetDeck(d.id); toast('リセットしました'); rerender(); },
    'reset-all': async () => { if (!await confirmDlg('すべてのデータを初期化', '学習記録・設定・お気に入り・メモ・統計をすべて消します。', '初期化する', true)) return; resetAll(); host.applyTheme(); toast('初期化しました'); rerender(); },
    'check-update': async () => { try { const r = await navigator.serviceWorker.getRegistration(); if (r) { await r.update(); toast(r.waiting || r.installing ? '新しいバージョンを取得しました' : '最新のバージョンです', { kind: 'ok' }); } else toast('更新を確認できませんでした'); } catch (e) { toast('更新を確認できませんでした(オフライン?)', { kind: 'ng' }); } },
    patchnotes: () => showPatchNotes(),
    shortcuts: () => alertDlg('キーボードショートカット', '<ul class="kbd"><li><kbd>1</kbd>〜<kbd>4</kbd> 選択肢を選ぶ</li><li><kbd>Enter</kbd> 決定 / 次へ</li><li><kbd>Space</kbd> 音声をもう一度</li><li><kbd>Tab</kbd> ヒント(入力問題)</li><li><kbd>Space</kbd> カードをめくる</li><li><kbd>1</kbd>〜<kbd>4</kbd> カードの評価(めくった後)</li><li><kbd>←</kbd><kbd>→</kbd> もう一度 / 良い</li><li><kbd>Esc</kbd> 中断</li></ul>'),
  });
  function authSheet(mode) {
    const su = mode === 'signup', rem = cloud.state().remember;
    sheet(`<p class="muted s">${su ? 'ユーザーIDとパスワードを決めてください。' : 'ユーザーIDとパスワードを入力してください。'}</p>
      <input class="acct-in" id="aid" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="ユーザーID(英数字と _ . - の3〜20文字)">
      <input class="acct-in" id="apw" type="password" autocomplete="${su ? 'new-password' : 'current-password'}" placeholder="パスワード(6文字以上)">
      ${su ? '<input class="acct-in" id="apw2" type="password" autocomplete="new-password" placeholder="パスワード(確認)">' : ''}
      <label class="swrow"><span>この端末にログイン状態を保存<small>オフ: ブラウザを閉じるとログアウト(共用の端末向け)</small></span><input type="checkbox" class="sw" id="arem" ${rem ? 'checked' : ''}></label>
      <div class="acct-err" id="aerr"></div>
      <button class="btn pri lg blk" id="ago">${su ? 'アカウントを作る' : 'ログイン'}</button>
      ${su ? '<p class="muted s">メールアドレスは不要です。パスワードを忘れると復旧できないので、控えておいてください。</p>' : ''}`, {
      title: su ? '新規登録' : 'ログイン', onMount: sh => {
        const $ = q => sh.body.querySelector(q), err = m => { $('#aerr').textContent = m; };
        const go = async () => {
          const id = $('#aid').value.trim(), pw = $('#apw').value;
          if (su && pw !== $('#apw2').value) return err('パスワードが一致しません');
          if (!id || !pw) return err('IDとパスワードを入力してください');
          const btn = $('#ago'); btn.disabled = true; err('');
          try { const ok = await (su ? cloud.signUp : cloud.signIn)(id, pw, $('#arem').checked); if (ok) { sh.close(); toast(su ? 'アカウントを作りました' : 'ログインしました', { kind: 'ok' }); } }
          catch (e) { err(e.message); } finally { btn.disabled = false; }
        };
        $('#ago').onclick = go; sh.body.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
        setTimeout(() => $('#aid').focus(), 60);
      },
    });
  }
  const markBackup = () => { const m = stats.meta(); m.lastBackup = Date.now(); save('meta', m); };
  async function doImport(text) {
    let obj; try { obj = JSON.parse(text); } catch (e) { return toast('読み込めませんでした(形式が違います)', { kind: 'ng' }); }
    if (!obj || obj.app !== 'vocab-hub') return toast('このアプリのバックアップではありません', { kind: 'ng' });
    const when = obj.exported ? new Date(obj.exported).toLocaleString('ja-JP') : '不明';
    const r = await dialog({ title: 'バックアップを復元', body: `<p>作成日時: ${esc(when)}</p><p><b>統合</b>: いまの記録と合わせます(おすすめ)<br><b>置き換え</b>: いまの記録を消して、バックアップの内容にします</p>`, actions: [{ label: 'キャンセル', value: null }, { label: '置き換え', kind: 'dng', value: 'replace' }, { label: '統合', kind: 'pri', value: 'merge' }], dismiss: null });
    if (!r) return;
    try { importAll(obj, r); host.applyTheme(); toast('復元しました', { kind: 'ok' }); rerender(); } catch (e) { toast(e.message || '復元に失敗しました', { kind: 'ng' }); }
  }
  draw();
}
