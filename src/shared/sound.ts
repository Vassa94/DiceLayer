/**
 * Real CC0 recorded tabletop dice-on-wood audio playback via Web Audio API
 * (instant zero-latency BufferSource playback with subtle pitch variation),
 * plus clean chimes for natural 20 / natural 1.
 */

const SINGLE_DIE_URLS = [
  "/assets/sounds/die-throw.wav",
  "/assets/sounds/dice-roll-wood.wav",
];

const MULTI_DIE_URLS = [
  "/assets/sounds/dice-roll-wood.wav",
  "/assets/sounds/dice-throw-1.wav",
  "/assets/sounds/dice-throw-2.wav",
];

const ALL_SOUND_URLS = Array.from(
  new Set([...SINGLE_DIE_URLS, ...MULTI_DIE_URLS])
);

let audioCtx: AudioContext | null = null;
const bufferCache = new Map<string, AudioBuffer>();
let preloadPromise: Promise<void> | null = null;
let lastUrlPlayed = "";

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

async function loadBuffer(url: string): Promise<AudioBuffer | null> {
  const cached = bufferCache.get(url);
  if (cached) return cached;

  const ctx = getCtx();
  if (!ctx) return null;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuf);
    bufferCache.set(url, decoded);
    return decoded;
  } catch (err) {
    console.warn(`Could not decode dice sound ${url}:`, err);
    return null;
  }
}

export function preloadRollSounds(): void {
  if (preloadPromise) return;
  preloadPromise = Promise.all(ALL_SOUND_URLS.map((u) => loadBuffer(u))).then(
    () => undefined
  );
}

function pickUrl(diceCount: number): string {
  const pool = diceCount <= 1 ? SINGLE_DIE_URLS : MULTI_DIE_URLS;
  const candidates = pool.filter((u) => u !== lastUrlPlayed);
  const chosen =
    candidates.length > 0
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : pool[Math.floor(Math.random() * pool.length)];
  lastUrlPlayed = chosen;
  return chosen;
}

export function playRollSound(diceCount = 1): void {
  const ctx = getCtx();
  const url = pickUrl(diceCount);

  const playFromBuffer = (buf: AudioBuffer) => {
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    // Slight natural speed/pitch variation (±5%) so consecutive rolls feel organic
    src.playbackRate.value = 0.95 + Math.random() * 0.1;

    const gain = ctx.createGain();
    gain.gain.value = 1.0;

    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);
  };

  const cached = bufferCache.get(url);
  if (cached && ctx) {
    playFromBuffer(cached);
    return;
  }

  // Fallback / first-load async path
  void loadBuffer(url).then((buf) => {
    if (buf && ctx) {
      playFromBuffer(buf);
    } else if (typeof Audio !== "undefined") {
      const audio = new Audio(url);
      audio.volume = 1.0;
      void audio.play().catch(() => {});
    }
  });
}

export function playResultPop(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(659.25, now); // E5
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.06); // A5

  gain.gain.setValueAtTime(0.0008, now);
  gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.2);
}

export function playCritSound(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.075;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 3200;

    gain.gain.setValueAtTime(0.0008, start);
    gain.gain.linearRampToValueAtTime(0.28, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.5);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + 0.55);
  });
}

export function playFumbleSound(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [246.94, 196.0, 146.83]; // B3 -> G3 -> D3

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.16;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 650;

    gain.gain.setValueAtTime(0.0008, start);
    gain.gain.linearRampToValueAtTime(0.32, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.34);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.36);
  });
}
