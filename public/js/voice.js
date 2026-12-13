// Áudio: tocar a fala da IA, ler uma frase em voz alta e gravar a voz da usuária.
import { post } from './api.js';
import { rateFor } from './levels.js';
import { createPcmAssembler } from './pcm.js';

let currentAudio = null;
let tutorAudio = null;
let currentClip = null;
export const isAudioPlaying = () => Boolean(currentClip) || Boolean(currentAudio && !currentAudio.paused && !currentAudio.ended);
export const stopAudio = () => { currentClip?.stop(); if (currentAudio) currentAudio.pause(); };

// ---------- voz em fluxo ----------
// O servidor manda o áudio em pedaços (PCM). Começamos a tocar o primeiro pedaço enquanto o resto ainda chega:
// a fala sai em ~0,5 s em vez de esperar a frase inteira ficar pronta. O ritmo do nível já vem aplicado pelo servidor;
// aqui só tocamos com o tom do personagem (playbackRate).
let audioCtx = null;
const getCtx = () => (audioCtx ||= new (window.AudioContext || window.webkitAudioContext)());
export const streamSupported = () => Boolean(window.AudioContext || window.webkitAudioContext) && typeof ReadableStream !== 'undefined';
// Celulares só liberam o som depois de um toque: o primeiro toque já deixa o contexto de áudio pronto.
['pointerdown', 'touchend', 'keydown'].forEach((ev) => addEventListener(ev, () => { if (streamSupported()) { const c = getCtx(); if (c.state === 'suspended') c.resume(); } }, { passive: true }));

const FIRST_BLOCK_SECONDS = 0.3;

// Pede a fala e devolve { play(bubble), cancel() } assim que o primeiro pedaço chegou. Lança se não der.
export async function openStream(speaker, text, level) {
  const res = await fetch('/api/speak-stream', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ speaker, text, level }) });
  if (!res.ok || !res.body) throw new Error('Voz em fluxo indisponível');
  const sr = Number(res.headers.get('x-sample-rate')) || 24000;
  const pb = Number(res.headers.get('x-playback-rate')) || 1;
  const reader = res.body.getReader();
  const asm = createPcmAssembler(Math.round(sr * FIRST_BLOCK_SECONDS));
  const blocks = [];
  let ended = false;
  let onData = null;
  const emit = () => { const f = onData; if (f) f(); };
  (async () => {
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const b of asm.push(value)) blocks.push(b);
        emit();
      }
      for (const b of asm.flush()) blocks.push(b);
    } catch { /* o que já chegou toca; o resto se perde */ }
    ended = true;
    emit();
  })();

  await new Promise((resolve) => { onData = () => { if (blocks.length || ended) { onData = null; resolve(); } }; onData(); });
  if (!blocks.length) throw new Error('Áudio vazio');

  let player = false;
  const clip = {
    stop() {},
    cancel() { if (!player) reader.cancel().catch(() => {}); },
    play(bubble) {
      return new Promise((resolve) => {
        const ctx = getCtx();
        ctx.resume?.();
        const sources = [];
        let next = ctx.currentTime + 0.05;
        let index = 0;
        let active = 0;
        let over = false;
        const finish = () => {
          if (over) return;
          over = true;
          onData = null;
          bubble?.classList.remove('speaking');
          if (currentClip === clip) currentClip = null;
          resolve();
        };
        const check = () => { if (ended && index >= blocks.length && active === 0) finish(); };
        const schedule = () => {
          while (!over && index < blocks.length) {
            const samples = blocks[index++];
            const buffer = ctx.createBuffer(1, samples.length, sr);
            buffer.copyToChannel(samples, 0);
            const src = ctx.createBufferSource();
            src.buffer = buffer;
            src.playbackRate.value = pb;
            src.connect(ctx.destination);
            const at = Math.max(next, ctx.currentTime);
            src.start(at);
            next = at + buffer.duration / pb;
            active++;
            sources.push(src);
            src.onended = () => { active--; check(); };
          }
          check();
        };
        player = true;
        clip.stop = () => {
          sources.forEach((s) => { try { s.stop(); } catch { /* já parou */ } });
          reader.cancel().catch(() => {});
          finish();
        };
        if (currentClip && currentClip !== clip) currentClip.stop();
        currentClip = clip;
        bubble?.classList.add('speaking');
        onData = schedule;
        schedule();
      });
    },
  };
  return clip;
}

// Toca uma fala. O tom (pitch) do personagem já está no áudio; aqui só ajustamos o ritmo pelo nível da aluna,
// sempre preservando o tom.
export function playWav(base64, bubble, { pitch = 1, level } = {}) {
  return new Promise((resolve, reject) => {
    const done = () => bubble?.classList.remove('speaking');
    currentAudio = new Audio('data:audio/wav;base64,' + base64);
    currentAudio.preservesPitch = currentAudio.mozPreservesPitch = currentAudio.webkitPreservesPitch = true;
    currentAudio.defaultPlaybackRate = currentAudio.playbackRate = rateFor(level, pitch);
    currentAudio.onended = () => { done(); resolve(); };
    currentAudio.onpause = () => { done(); resolve(); };   // Parar, ou áudio pausado por fora: a fala termina em vez de ficar pendurada
    currentAudio.onerror = (e) => { done(); reject(e); };
    bubble?.classList.add('speaking');
    currentAudio.play().catch((e) => { done(); reject(e); });
  });
}

// Lê um texto com a voz do tutor (Deepgram). Sem voz configurada, cai no leitor do navegador.
export async function speakText(text, { voiceReady = true } = {}) {
  if (voiceReady) {
    try {
      const { audio } = await post('/api/speak', { speaker: 'tutor', text });
      if (tutorAudio) tutorAudio.pause();
      tutorAudio = new Audio('data:audio/wav;base64,' + audio);
      await tutorAudio.play();
      return;
    } catch { /* tenta o leitor do navegador */ }
  }
  if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
}

// ---------- microfone ----------
// O navegador grava; o servidor manda o áudio ao Deepgram, que devolve o texto e as palavras pouco claras.
// A gravação para sozinha quando você fica em silêncio, ou ao tocar no microfone de novo.
const SPEECH_RMS = 0.02;
const SILENCE_MS = 1400;
const NO_SPEECH_MS = 8000;
const MAX_REC_MS = 30000;

export const micSupported = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

// Devolve { stop, done } ou lança se o microfone não abrir. done resolve com { blob } ou { blob: null, reason }.
export async function startRecording({ silenceMs = SILENCE_MS } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const chunks = [];
  const recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };

  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const samples = new Uint8Array(analyser.fftSize);

  const m = { heard: false, startedAt: Date.now(), lastVoice: Date.now(), discard: false };
  const stop = () => { if (recorder.state !== 'inactive') recorder.stop(); };
  const timer = setInterval(() => {
    analyser.getByteTimeDomainData(samples);
    let sum = 0;
    for (const v of samples) { const x = (v - 128) / 128; sum += x * x; }
    const now = Date.now();
    if (Math.sqrt(sum / samples.length) > SPEECH_RMS) { m.heard = true; m.lastVoice = now; }
    if (m.heard && now - m.lastVoice > silenceMs) stop();
    else if (!m.heard && now - m.startedAt > NO_SPEECH_MS) { m.discard = true; stop(); }
    else if (now - m.startedAt > MAX_REC_MS) stop();
  }, 100);

  const done = new Promise((resolve) => {
    recorder.onstop = () => {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      if (m.discard || !m.heard) return resolve({ blob: null, reason: 'silence' });
      resolve({ blob: new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }) });
    };
  });
  recorder.start();
  return { stop, done };
}

// Manda a gravação ao servidor e devolve { text, unclear }.
export async function transcribe(blob) {
  const res = await fetch('/api/transcribe', { method: 'POST', headers: { 'Content-Type': blob.type || 'audio/webm' }, body: blob });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro desconhecido');
  return { text: data.text || '', unclear: data.unclear || [] };
}
