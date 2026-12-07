/**
 * Lip-sync for the ElderDocAI 3D assistant.
 *
 * Produces weights for the 15 Oculus visemes (viseme_sil … viseme_U) that the
 * avatar's face supports. Two sources are available:
 *
 *  1. Text timeline (used today with the browser's SpeechSynthesis):
 *     the spoken text is converted to a viseme timeline (English graphemes,
 *     Korean Hangul decomposed into initial/medial/final jamo). Word
 *     `boundary` events from SpeechSynthesis re-anchor the timeline and
 *     adapt its speed, so the mouth stays in step with the actual voice.
 *
 *  2. Audio analysis (for future voice interaction): attachAudio() accepts an
 *     HTMLMediaElement (e.g. server TTS audio) or a MediaStream (e.g. a
 *     realtime voice channel) and drives the mouth from loudness and
 *     spectral balance.
 *
 * Nothing in this file depends on React or three.js.
 */

export const VISEMES = [
  "viseme_sil",
  "viseme_PP",
  "viseme_FF",
  "viseme_TH",
  "viseme_DD",
  "viseme_kk",
  "viseme_CH",
  "viseme_SS",
  "viseme_nn",
  "viseme_RR",
  "viseme_aa",
  "viseme_E",
  "viseme_I",
  "viseme_O",
  "viseme_U",
];
const V = Object.fromEntries(VISEMES.map((name, i) => [name.slice(7), i]));

// --------------------------------------------------------------- Korean
// Hangul syllable = 0xAC00 + (initial * 21 + medial) * 28 + final
const KO_INITIAL = [
  "kk", "kk", "nn", "DD", "DD", "nn", "PP", "PP", "PP", "SS",
  "SS", null, "CH", "CH", "CH", "kk", "DD", "PP", null,
];
// [viseme, weight] parts; diphthongs glide through two shapes
const KO_MEDIAL = [
  [["aa", 1]], // ㅏ
  [["E", 0.9]], // ㅐ
  [["I", 0.5], ["aa", 1]], // ㅑ
  [["I", 0.5], ["E", 0.9]], // ㅒ
  [["aa", 0.7]], // ㅓ
  [["E", 0.9]], // ㅔ
  [["I", 0.5], ["aa", 0.7]], // ㅕ
  [["I", 0.5], ["E", 0.9]], // ㅖ
  [["O", 1]], // ㅗ
  [["U", 0.6], ["aa", 1]], // ㅘ
  [["U", 0.6], ["E", 0.9]], // ㅙ
  [["U", 0.6], ["E", 0.9]], // ㅚ
  [["I", 0.5], ["O", 1]], // ㅛ
  [["U", 1]], // ㅜ
  [["U", 0.7], ["aa", 0.7]], // ㅝ
  [["U", 0.6], ["E", 0.9]], // ㅞ
  [["U", 0.6], ["I", 0.8]], // ㅟ
  [["I", 0.5], ["U", 1]], // ㅠ
  [["I", 0.6]], // ㅡ
  [["I", 0.6], ["I", 0.8]], // ㅢ
  [["I", 0.9]], // ㅣ
];
const KO_FINAL = [
  null, "kk", "kk", "kk", "nn", "nn", "nn", "DD", "nn", "kk",
  "PP", "nn", "nn", "nn", "PP", "nn", "PP", "PP", "PP", "DD",
  "DD", "kk", "DD", "DD", "kk", "DD", "PP", "DD",
];

// -------------------------------------------------------------- English
const EN_DIGRAPHS = {
  th: [["TH", 0.5]], // full TH protrudes the tongue too far on MPFB faces
  sh: [["CH", 0.9]],
  ch: [["CH", 0.9]],
  ph: [["FF", 0.9]],
  wh: [["U", 0.7]],
  ng: [["kk", 0.6]],
  ck: [["kk", 0.7]],
  qu: [["kk", 0.6], ["U", 0.8]],
  oo: [["U", 1]],
  ee: [["I", 0.9]],
  ea: [["I", 0.9]],
  ai: [["E", 0.9]],
  ay: [["E", 0.9]],
  oa: [["O", 1]],
  ou: [["aa", 0.8], ["U", 0.7]],
  ow: [["O", 0.9], ["U", 0.6]],
  oi: [["O", 0.9], ["I", 0.7]],
  oy: [["O", 0.9], ["I", 0.7]],
  au: [["O", 0.9]],
  aw: [["O", 0.9]],
  er: [["RR", 0.8]],
  ir: [["RR", 0.8]],
  ur: [["RR", 0.8]],
};
const EN_SINGLE = {
  a: [["aa", 1]],
  e: [["E", 0.85]],
  i: [["I", 0.85]],
  o: [["O", 1]],
  u: [["U", 0.9]],
  y: [["I", 0.7]],
  b: [["PP", 1]],
  m: [["PP", 1]],
  p: [["PP", 1]],
  f: [["FF", 0.9]],
  v: [["FF", 0.9]],
  d: [["DD", 0.75]],
  t: [["DD", 0.75]],
  n: [["nn", 0.75]],
  l: [["nn", 0.75]],
  s: [["SS", 0.8]],
  z: [["SS", 0.8]],
  x: [["kk", 0.6], ["SS", 0.8]],
  c: [["kk", 0.7]],
  k: [["kk", 0.7]],
  g: [["kk", 0.7]],
  q: [["kk", 0.7]],
  j: [["CH", 0.9]],
  r: [["RR", 0.8]],
  w: [["U", 0.8]],
  h: [["aa", 0.25]],
};
const isVowelViseme = (v) => v === "aa" || v === "E" || v === "I" || v === "O" || v === "U";
const isLetter = (ch) => /[a-z]/i.test(ch);

/**
 * Converts text to a viseme timeline.
 * @returns {{segments: Array<{t:number,d:number,v:number,w:number}>,
 *            charTimes: Float32Array, duration: number}}
 *          segments: start time (s), duration (s), viseme index, weight.
 *          charTimes[i]: timeline time at which text[i] starts.
 */
export function buildVisemeTimeline(text, lang = "en", rate = 1) {
  const src = String(text || "");
  const r = Math.max(0.3, rate || 1);
  const syllable = 1 / (5.6 * r); // Korean syllable duration
  const unit = 1 / (12.5 * r); // English letter duration unit
  const segments = [];
  const charTimes = new Float32Array(src.length + 1);
  let t = 0;

  const push = (viseme, weight, duration) => {
    segments.push({ t, d: duration, v: V[viseme], w: weight });
    t += duration;
  };
  const pause = (duration) => {
    segments.push({ t, d: duration, v: V.sil, w: 0 });
    t += duration;
  };

  let i = 0;
  while (i < src.length) {
    charTimes[i] = t;
    const ch = src[i];
    const code = ch.charCodeAt(0);

    if (code >= 0xac00 && code <= 0xd7a3) {
      const s = code - 0xac00;
      const ini = KO_INITIAL[Math.floor(s / 588)];
      const med = KO_MEDIAL[Math.floor((s % 588) / 28)];
      const fin = KO_FINAL[s % 28];
      const parts = [];
      if (ini) parts.push([ini, 0.75, 0.26]);
      const vowelShare = fin ? 0.52 : 0.74;
      med.forEach(([v, w]) => parts.push([v, w, vowelShare / med.length]));
      if (fin) parts.push([fin, 0.65, 0.22]);
      const total = parts.reduce((acc, p) => acc + p[2], 0);
      parts.forEach(([v, w, share]) => push(v, w, (share / total) * syllable));
      i += 1;
      continue;
    }

    if (isLetter(ch)) {
      const lower = ch.toLowerCase();
      const pair = (lower + (src[i + 1] || "")).toLowerCase();
      // silent final "e" (e.g. "care", "take")
      if (lower === "e" && !isLetter(src[i + 1] || "") && isLetter(src[i - 1] || "") && isLetter(src[i - 2] || "")) {
        push("E", 0.2, unit * 0.4);
        i += 1;
        continue;
      }
      const parts = EN_DIGRAPHS[pair] || EN_SINGLE[lower] || [["aa", 0.5]];
      const consumed = EN_DIGRAPHS[pair] ? 2 : 1;
      parts.forEach(([v, w]) => push(v, w, unit * (isVowelViseme(v) ? 1.25 : 0.85)));
      if (consumed === 2) charTimes[i + 1] = charTimes[i];
      i += consumed;
      continue;
    }

    if (/\d/.test(ch)) {
      // digits are read as words; approximate with two generic syllables
      push("E", 0.8, 0.1 / r);
      push("aa", 0.9, 0.12 / r);
    } else if (/\s/.test(ch)) {
      if (ch === "\n") pause(0.32 / r);
      else pause(0.035 / r);
    } else if (/[,;:·、，]/.test(ch)) {
      pause(0.22 / r);
    } else if (/[.!?。！？…]/.test(ch)) {
      pause(0.38 / r);
    } else if (/[a-zA-Zㄱ-ㆎ]/.test(ch)) {
      push("aa", 0.6, 0.12 / r);
    }
    i += 1;
  }
  charTimes[src.length] = t;
  return { segments, charTimes, duration: t };
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const nowMs = () =>
  typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();

/**
 * Bridges speech events to viseme weights. One instance per avatar.
 *
 *   speech.begin(text, { lang, rate })  when audio starts
 *   speech.boundary(charIndex)          on SpeechSynthesis word boundaries
 *   speech.end()                        when audio stops
 *   speech.attachAudio(mediaElOrStream) for audio-driven lip-sync
 *   speech.sample(out)                  each frame; fills out[VISEMES.length]
 */
export class SpeechAnimator {
  constructor() {
    this.timeline = null;
    this.active = false;
    this.anchorReal = 0;
    this.anchorTl = 0;
    this.speed = 1;
    this.audio = null;
    this.audioContext = null;
    this.seed = 1;
  }

  begin(text, { lang = "en", rate = 1 } = {}) {
    this.timeline = buildVisemeTimeline(text, lang, rate);
    this.active = true;
    this.anchorReal = nowMs();
    this.anchorTl = 0;
    this.speed = 1;
    this.startedAt = this.anchorReal;
  }

  boundary(charIndex) {
    if (!this.active || !this.timeline) return;
    const { charTimes } = this.timeline;
    const expected = charTimes[clamp(charIndex | 0, 0, charTimes.length - 1)];
    const now = nowMs();
    const elapsed = (now - this.startedAt) / 1000;
    if (elapsed > 0.25 && expected > 0.25) {
      // timeline seconds per real second, smoothed
      this.speed = clamp(this.speed * 0.5 + (expected / elapsed) * 0.5, 0.5, 2);
    }
    this.anchorReal = now;
    this.anchorTl = expected;
  }

  end() {
    this.active = false;
  }

  get isActive() {
    return this.active || !!this.audio;
  }

  /** Fills `out` (length VISEMES.length) with target weights; returns energy 0..1. */
  sample(out) {
    out.fill(0);
    if (this.audio) return this.sampleAudio(out);
    if (!this.active || !this.timeline) return 0;
    const t = this.anchorTl + ((nowMs() - this.anchorReal) / 1000) * this.speed;
    const { segments, duration } = this.timeline;
    if (t >= duration) return this.sampleGeneric(t, out);
    let lo = 0;
    let hi = segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segments[mid].t <= t) lo = mid;
      else hi = mid - 1;
    }
    const seg = segments[lo];
    if (!seg || seg.w === 0) return 0;
    out[seg.v] = seg.w;
    return seg.w;
  }

  // Speech outlasted the estimate (slow voice, no boundary events):
  // keep a natural syllable rhythm until end() is called.
  sampleGeneric(t, out) {
    const SHAPES = [V.aa, V.E, V.O, V.nn, V.I, V.PP, V.aa, V.DD, V.U, V.E];
    const step = Math.floor(t / 0.14);
    if (step % 7 === 6) return 0; // short breath gap
    const pick = SHAPES[(step * 7 + 3) % SHAPES.length];
    const w = 0.55 + 0.35 * ((step * 13) % 5) / 4;
    out[pick] = w;
    return w;
  }

  /**
   * Drive the mouth from real audio. `source` is an HTMLMediaElement
   * (it keeps playing through the speakers) or a MediaStream.
   * Returns a function that detaches the audio.
   */
  attachAudio(source) {
    this.detachAudio();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return () => {};
    this.audioContext = this.audioContext || new Ctx();
    const ctx = this.audioContext;
    const isStream = typeof MediaStream !== "undefined" && source instanceof MediaStream;
    const node = isStream ? ctx.createMediaStreamSource(source) : ctx.createMediaElementSource(source);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.55;
    node.connect(analyser);
    if (!isStream) analyser.connect(ctx.destination);
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    this.audio = {
      node,
      analyser,
      time: new Uint8Array(analyser.fftSize),
      freq: new Uint8Array(analyser.frequencyBinCount),
    };
    return () => this.detachAudio();
  }

  detachAudio() {
    if (!this.audio) return;
    try {
      this.audio.node.disconnect();
      this.audio.analyser.disconnect();
    } catch (err) {
      // already disconnected
    }
    this.audio = null;
  }

  sampleAudio(out) {
    const { analyser, time, freq } = this.audio;
    analyser.getByteTimeDomainData(time);
    let sum = 0;
    for (let i = 0; i < time.length; i++) {
      const s = (time[i] - 128) / 128;
      sum += s * s;
    }
    const rms = Math.sqrt(sum / time.length);
    const open = clamp((rms - 0.015) * 7, 0, 1);
    if (open <= 0) return 0;
    analyser.getByteFrequencyData(freq);
    const hz = analyser.context.sampleRate / analyser.fftSize;
    const band = (a, b) => {
      let s = 0;
      for (let i = Math.floor(a / hz); i < Math.min(freq.length, Math.ceil(b / hz)); i++) s += freq[i];
      return s;
    };
    const low = band(90, 700);
    const mid = band(700, 2200);
    const high = band(2200, 7000);
    const total = low + mid + high || 1;
    out[V.aa] = open * (mid / total) * 1.4;
    out[V.O] = open * (low / total) * 1.2;
    out[V.E] = open * (high / total) * 0.9;
    out[V.SS] = high / total > 0.45 ? open * 0.6 : 0;
    return open;
  }
}

export function createSpeechAnimator() {
  return new SpeechAnimator();
}
