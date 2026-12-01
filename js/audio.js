// 音声: 読み上げ(TTS)・効果音・振動・音声認識
import { cfg } from './store.js';

export const hasTTS = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let voices = [];
const refresh = () => { try { voices = speechSynthesis.getVoices() || []; } catch (e) { voices = []; } };
if (hasTTS) { refresh(); try { speechSynthesis.addEventListener('voiceschanged', refresh); } catch (e) { speechSynthesis.onvoiceschanged = refresh; } }
const norm = l => String(l || '').toLowerCase().replace('_', '-');
export const voiceList = prefix => { refresh(); return voices.filter(v => norm(v.lang).startsWith(prefix)); };
function chooseVoice(lang) {
  refresh(); if (!voices.length) return null;
  const en = norm(lang).startsWith('en');
  if (en && cfg.voice) { const v = voices.find(v => v.voiceURI === cfg.voice); if (v) return v; }
  const want = en ? (cfg.accentEn === 'uk' ? 'en-gb' : 'en-us') : norm(lang);
  const c = voices.filter(v => norm(v.lang) === want);
  const score = v => (/enhanced|premium|siri/i.test(v.name) ? 3 : 0) + (/samantha|daniel|kyoko|google/i.test(v.name) ? 2 : 0) + (v.localService ? 1 : 0);
  return c.sort((a, b) => score(b) - score(a))[0] || voices.find(v => norm(v.lang).startsWith(want.slice(0, 2))) || null;
}
let curEnd = null;
export function stopSpeak() { try { speechSynthesis.cancel(); } catch (e) { /* 無視 */ } if (curEnd) { const f = curEnd; curEnd = null; f(); } }
export function speak(text, { lang = 'en-US', slow = false } = {}) {
  return new Promise(res => {
    if (!hasTTS || !text) return res();
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang; u.volume = cfg.tts; u.rate = (norm(lang).startsWith('en') ? cfg.rate : .95) * (slow ? .6 : 1);
      const v = chooseVoice(lang); if (v) u.voice = v;
      let done = false; const fin = () => { if (!done) { done = true; curEnd = null; res(); } };
      u.onend = fin; u.onerror = fin; curEnd = fin;
      setTimeout(fin, 15000);
      speechSynthesis.speak(u);
    } catch (e) { res(); }
  });
}

// ---- 効果音 ----
let AC;
const ctxA = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; } catch (e) { return null; } };
function tone(c, f, t0, d, type, g, to) {
  const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, c.currentTime + t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, c.currentTime + t0 + d);
  o.connect(a); a.connect(c.destination); const t = c.currentTime + t0;
  a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.start(t); o.stop(t + d + .02);
}
export function sfx(name, n = 0) {
  if (cfg.sfx <= 0) return; const c = ctxA(); if (!c) return; const g = cfg.sfx * .4;
  try {
    if (name === 'ok') { const k = Math.pow(2, Math.min(n, 7) / 12); tone(c, 988 * k, 0, .12, 'sine', g); tone(c, 1319 * k, .1, .25, 'sine', g); }
    else if (name === 'ng') { tone(c, 190, 0, .35, 'sawtooth', g * .5, 110); }
    else if (name === 'done') { [523, 659, 784, 1047].forEach((f, i) => tone(c, f, i * .11, .3, 'triangle', g)); }
    else if (name === 'tap') { tone(c, 620, 0, .05, 'sine', g * .6); }
    else if (name === 'flip') { tone(c, 420, 0, .07, 'triangle', g * .5, 640); }
    else if (name === 'tick') { tone(c, 1500, 0, .03, 'square', g * .25); }
  } catch (e) { /* 無視 */ }
}
export const haptic = p => { if (cfg.haptic && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* 無視 */ } };

// ---- 音声認識(対応ブラウザのみ) ----
const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
export const canRecognize = !!SR;
export function recognize({ lang = 'en-US', onResult, onEnd, onError }) {
  if (!SR) { onError && onError('unsupported'); return { stop() { } }; }
  let r; try { r = new SR(); } catch (e) { onError && onError('unsupported'); return { stop() { } }; }
  r.lang = lang; r.interimResults = false; r.maxAlternatives = 5; r.continuous = false;
  let got = false;
  r.onresult = e => { got = true; onResult([...e.results[0]].map(a => a.transcript)); };
  r.onerror = e => onError && onError(e.error);
  r.onend = () => { onEnd && onEnd(got); };
  try { r.start(); } catch (e) { onError && onError('start-failed'); }
  return { stop() { try { r.stop(); } catch (e) { /* 無視 */ } }, abort() { try { r.abort(); } catch (e) { /* 無視 */ } } };
}
