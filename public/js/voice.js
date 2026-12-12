// Áudio: tocar a fala da IA, ler uma frase em voz alta e gravar a voz da usuária.
import { post } from './api.js';
import { keepsPitch, rateFor } from './levels.js';

let currentAudio = null;
let tutorAudio = null;
export const isAudioPlaying = () => Boolean(currentAudio && !currentAudio.paused && !currentAudio.ended);
export const stopAudio = () => { if (currentAudio) currentAudio.pause(); };

// Toca uma fala. rate > 1 deixa a voz mais aguda (é assim que a Lily soa mais jovem). O nível da aluna
// só mexe na velocidade; o tom só muda para quem já tem a voz alterada.
export function playWav(base64, bubble, { charRate = 1, level } = {}) {
  return new Promise((resolve, reject) => {
    const done = () => bubble?.classList.remove('speaking');
    currentAudio = new Audio('data:audio/wav;base64,' + base64);
    const keep = keepsPitch(charRate);
    currentAudio.preservesPitch = currentAudio.mozPreservesPitch = currentAudio.webkitPreservesPitch = keep;
    currentAudio.defaultPlaybackRate = currentAudio.playbackRate = rateFor(level, charRate);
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
export async function startRecording() {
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
    if (m.heard && now - m.lastVoice > SILENCE_MS) stop();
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
