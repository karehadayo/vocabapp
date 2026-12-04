// アカウント(ID/パスワード・Google)と学習記録のクラウド同期。Firebase を使用(未設定なら無効)。
// 方針: 端末保存(localStorage)が主。ログイン中は「取得→統合→送信」で同期し、オフライン中の変更は次回に送る。
import { exportAll, importAll, snapshot, clearProgress, allKeys, load, on, VERSION } from './store.js';
import { dialog, toast } from './ui.js';
import { firebaseConfig } from './cloud-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const MAIL = '@users.vocab-hub.app';           // IDを疑似メールに変換(メールは送信されません)
const LS = 'vh2c:';                              // 同期用の端末情報(バックアップには含めない)
const ls = {
  get: k => { try { return localStorage.getItem(LS + k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(LS + k, String(v)); } catch (e) { /* 無視 */ } },
  del: k => { try { localStorage.removeItem(LS + k); } catch (e) { /* 無視 */ } },
};
export const enabled = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId);

const S = { status: enabled ? 'loading' : 'off', busy: false, error: '' };
let fb = null, user = null, applying = false, timer = 0, view = () => { }, opts = { onPulled() { }, busy: () => false }, lastCheck = 0, inLogin = false;
const listeners = [];
const setS = p => { Object.assign(S, p); listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } }); };
export const subscribe = f => { listeners.length = 0; listeners.push(f); };
export const state = () => ({
  ...S, enabled, user: user ? { uid: user.uid, name: displayName(), google: isGoogle() } : null,
  last: +ls.get('last') || 0, dirty: ls.get('dirty') === '1', remember: ls.get('remember') !== '0',
});
const isGoogle = () => !!(user && user.providerData && user.providerData.some(p => p.providerId === 'google.com'));
function displayName() {
  if (!user) return '';
  if (isGoogle()) return user.displayName || user.email || 'Googleアカウント';
  return (user.email || '').replace(MAIL, '');
}

// ---- 入力検査・エラー文 ----
export const validId = id => /^[A-Za-z0-9_.-]{3,20}$/.test(id);
const toMail = id => id.toLowerCase() + MAIL;
const MSG = {
  'auth/email-already-in-use': 'このIDはすでに使われています',
  'auth/invalid-credential': 'IDまたはパスワードが違います',
  'auth/user-not-found': 'IDまたはパスワードが違います',
  'auth/wrong-password': 'IDまたはパスワードが違います',
  'auth/invalid-email': 'IDの形式が正しくありません',
  'auth/weak-password': 'パスワードは6文字以上にしてください',
  'auth/too-many-requests': '試行回数が多すぎます。しばらくしてからやり直してください',
  'auth/network-request-failed': '通信できませんでした。接続を確認してください',
  'auth/operation-not-allowed': 'このログイン方法がFirebaseで有効になっていません(READMEを確認)',
  'auth/unauthorized-domain': 'このサイトのドメインがFirebaseの「承認済みドメイン」にありません',
  'auth/popup-blocked': 'ポップアップがブロックされました。許可してもう一度お試しください',
  'auth/requires-recent-login': '一度ログアウトして、ログインし直してからもう一度お試しください',
  'permission-denied': '保存が拒否されました(Firestoreのルール設定を確認)',
  unavailable: '通信できませんでした',
};
const errText = e => (e && (MSG[e.code] || MSG[(e.code || '').replace('firestore/', '')])) || (e && e.message) || 'エラーが発生しました';
const quiet = e => e && ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code);

// ---- 同期の対象 ----
const strip = keys => { const o = {}; for (const k in keys) if (k !== 'cfg' && k !== 'snap') o[k] = keys[k]; return o; };   // 設定は端末ごと
const sig = () => JSON.stringify(strip(exportAll().keys));
export const hasLocal = () => allKeys().some(k => /:p$/.test(k) ? Object.keys(load(k, {}) || {}).length > 0 : k === 'act' ? Object.keys(load(k, {}) || {}).length > 0 : false);

// ---- 起動 ----
async function loadFb() {
  if (fb) return fb;
  const [a, au, fs] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
  const app = a.initializeApp(firebaseConfig);
  fb = { au, fs, auth: au.getAuth(app), db: fs.getFirestore(app) };
  return fb;
}
export async function init(o = {}) {
  opts = { ...opts, ...o };
  if (!enabled) return;
  const retryLater = () => { setS({ status: 'offline' }); addEventListener('online', () => init(), { once: true }); };
  try { await loadFb(); } catch (e) { return retryLater(); }
  if (init.done) return; init.done = true;
  fb.au.getRedirectResult(fb.auth).catch(e => { if (!quiet(e)) { setS({ error: errText(e) }); toast(errText(e), { kind: 'ng', ms: 4500 }); } });
  fb.au.onAuthStateChanged(fb.auth, async u => {
    user = u;
    if (!u) { setS({ status: 'out', error: '' }); return; }
    setS({ status: 'in' });
    await onLogin();
  });
  document.addEventListener('visibilitychange', () => {
    if (!user) return;
    if (document.hidden) { if (ls.get('dirty') === '1') syncNow({ auto: true }); }
    else if (Date.now() - lastCheck > 60000) syncNow({ auto: true });
  });
  addEventListener('online', () => { if (user && ls.get('dirty') === '1') syncNow({ auto: true }); });
  on('saved', k => { if (!user || applying || k === 'cfg') return; ls.set('dirty', 1); schedule(8000); });
}
function schedule(ms) { clearTimeout(timer); timer = setTimeout(() => syncNow({ auto: true }), ms); }

async function onLogin() {
  if (inLogin) return; inLogin = true;
  try {
    const prev = ls.get('uid');
    if (prev && prev !== user.uid && hasLocal()) {
      const r = await dialog({
        title: 'この端末の学習記録について',
        body: '<p>この端末には、別のアカウントの学習記録が残っています。</p><p><b>統合する</b>: この端末の記録も、ログインしたアカウントに合わせます。<br><b>使わない</b>: この端末の記録は退避して、アカウントの記録だけにします(設定の「直前の状態に戻す」で戻せます)。</p>',
        actions: [{ label: 'ログアウト', value: null }, { label: '使わない', kind: 'dng', value: 'fresh' }, { label: '統合する', kind: 'pri', value: 'merge' }], dismiss: null,
      });
      if (r === null) { await fb.au.signOut(fb.auth); return; }
      if (r === 'fresh') { snapshot(); clearProgress(); }
    }
    ls.set('uid', user.uid);
    await syncNow({ first: true });
  } finally { inLogin = false; }
}

// ---- 同期(取得 → 統合 → 送信) ----
export async function syncNow(o = {}) {
  if (!user || S.busy) return false;
  if (o.auto && opts.busy()) { schedule(15000); return false; }   // 学習中は終わるまで待つ
  setS({ busy: true, error: '' });
  try {
    const ref = fb.fs.doc(fb.db, 'users', user.uid), snap = await fb.fs.getDoc(ref);
    let changed = false;
    if (snap.exists()) {
      const remote = JSON.parse(snap.data().data || '{}'), before = sig();
      applying = true;
      try { importAll({ app: 'vocab-hub', keys: strip(remote.keys || {}) }, 'merge', { noSnap: true }); } finally { applying = false; }
      changed = sig() !== before;
    }
    if (ls.get('dirty') === '1' || changed || !snap.exists() || o.manual || o.first) await push(ref);
    lastCheck = Date.now(); ls.set('last', Date.now());
    setS({ busy: false });
    if (changed && !opts.busy()) opts.onPulled();
    if (o.manual) toast(changed ? '同期しました(他の端末の記録を反映)' : '同期しました', { kind: 'ok' });
    return true;
  } catch (e) {
    console.error(e); setS({ busy: false, error: errText(e) });
    if (o.manual || o.first) toast('同期できませんでした: ' + errText(e), { kind: 'ng', ms: 4500 });
    return false;
  }
}
async function push(ref) {
  const json = JSON.stringify({ app: 'vocab-hub', schema: 2, keys: strip(exportAll().keys) });
  if (json.length > 900000) throw new Error('データが大きすぎて同期できません(バックアップ機能をご利用ください)');
  await fb.fs.setDoc(ref, { data: json, updated: fb.fs.serverTimestamp(), v: VERSION });
  ls.del('dirty');
}

// ---- アカウント操作 ----
async function persist(remember) {
  ls.set('remember', remember ? 1 : 0);
  await fb.au.setPersistence(fb.auth, remember ? fb.au.browserLocalPersistence : fb.au.browserSessionPersistence);
}
async function guard(fn) { try { return await fn(); } catch (e) { if (quiet(e)) return false; throw new Error(errText(e)); } }
export const signUp = (id, pw, remember = true) => guard(async () => {
  if (!validId(id)) throw { message: 'IDは英数字と _ . - の3〜20文字にしてください' };
  await loadFb(); await persist(remember);
  await fb.au.createUserWithEmailAndPassword(fb.auth, toMail(id), pw); return true;
});
export const signIn = (id, pw, remember = true) => guard(async () => {
  if (!validId(id)) throw { message: 'IDまたはパスワードが違います' };
  await loadFb(); await persist(remember);
  await fb.au.signInWithEmailAndPassword(fb.auth, toMail(id), pw); return true;
});
export const google = (remember = true) => guard(async () => {
  await loadFb(); await persist(remember);
  const p = new fb.au.GoogleAuthProvider(), standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (standalone) { await fb.au.signInWithRedirect(fb.auth, p); return true; }
  try { await fb.au.signInWithPopup(fb.auth, p); }
  catch (e) { if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { await fb.au.signInWithRedirect(fb.auth, p); } else throw e; }
  return true;
});
export async function logout() {
  if (user && ls.get('dirty') === '1') await syncNow({ auto: true });
  clearTimeout(timer); await fb.au.signOut(fb.auth);   // 端末の記録はそのまま残る
}
// この端末の内容でクラウドを置き換える
export async function forceUpload() {
  if (!user) return; setS({ busy: true });
  try { await push(fb.fs.doc(fb.db, 'users', user.uid)); ls.set('last', Date.now()); setS({ busy: false }); toast('この端末の記録でクラウドを置き換えました', { kind: 'ok' }); }
  catch (e) { setS({ busy: false, error: errText(e) }); toast(errText(e), { kind: 'ng' }); }
}
// クラウドの内容でこの端末を置き換える(設定は残る。「直前の状態に戻す」で元に戻せる)
export async function forceDownload() {
  if (!user) return; setS({ busy: true });
  try {
    const snap = await fb.fs.getDoc(fb.fs.doc(fb.db, 'users', user.uid));
    if (!snap.exists()) { setS({ busy: false }); return toast('クラウドにまだ記録がありません', { kind: 'ng' }); }
    const remote = JSON.parse(snap.data().data || '{}');
    applying = true;
    try { snapshot(); clearProgress(); importAll({ app: 'vocab-hub', keys: strip(remote.keys || {}) }, 'replace', { noSnap: true }); } finally { applying = false; }
    ls.set('last', Date.now()); ls.del('dirty'); setS({ busy: false }); toast('クラウドの記録に置き換えました', { kind: 'ok' }); opts.onPulled();
  } catch (e) { setS({ busy: false, error: errText(e) }); toast(errText(e), { kind: 'ng' }); }
}
export async function deleteAccount() {
  if (!user) return;
  try {
    await fb.fs.deleteDoc(fb.fs.doc(fb.db, 'users', user.uid));
    await fb.au.deleteUser(user);
    ls.del('uid'); ls.del('dirty'); ls.del('last'); toast('アカウントを削除しました(この端末の記録は残っています)', { kind: 'ok', ms: 4000 });
  } catch (e) { toast(errText(e), { kind: 'ng', ms: 4500 }); }
}
