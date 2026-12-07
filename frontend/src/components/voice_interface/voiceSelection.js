/**
 * Chooses a female text-to-speech voice for the ElderDocAI assistant.
 *
 * The Web Speech API does not report a voice's gender, so voices are ranked
 * by well-known names on Windows/Edge, Chrome, macOS/iOS and Android:
 * preferred natural female voices first, then any known female voice, then
 * voices of unknown gender, and known male voices last.
 */

// Adult female voices, best first, per language.
const PREFERRED = {
  en: ["aria", "jenny", "emma", "ava", "michelle", "sonia", "libby", "zira", "samantha", "allison", "karen", "moira", "serena"],
  ko: ["sunhi", "jimin", "seohyeon", "yujin", "soonbok", "heami", "yuna", "sora", "suhyun"],
};

const FEMALE = new Set([
  ...PREFERRED.en,
  ...PREFERRED.ko,
  // Microsoft
  "sara", "jane", "nancy", "amber", "ashley", "cora", "elizabeth", "monica", "maisie", "hazel",
  "susan", "catherine", "natasha", "clara", "linda", "heather",
  // Apple
  "tessa", "victoria", "zoe", "nicky", "kate", "fiona", "veena", "kathy", "princess",
  "female",
]);
const FEMALE_PHRASES = ["google us english", "google 한국의"];

const MALE = new Set([
  "david", "mark", "guy", "andrew", "brian", "christopher", "eric", "roger", "steffan", "davis",
  "jason", "tony", "ryan", "thomas", "george", "james", "william", "liam", "injoon", "hyunsu",
  "bongjin", "gookmin", "alex", "daniel", "fred", "tom", "aaron", "arthur", "oliver", "rishi",
  "gordon", "lee", "minsu", "jian", "male",
]);

const QUALITY = /\b(natural|neural|online|enhanced|premium)\b/i;

function words(name) {
  return String(name || "")
    .toLowerCase()
    .split(/[^a-z가-힣]+/)
    .filter(Boolean);
}

/** "female" | "male" | "unknown" */
export function voiceGender(voice) {
  const name = String((voice && voice.name) || "").toLowerCase();
  const tokens = words(name);
  if (FEMALE_PHRASES.some((p) => name.includes(p)) || tokens.some((t) => FEMALE.has(t))) return "female";
  if (tokens.some((t) => MALE.has(t))) return "male";
  return "unknown";
}

/**
 * @param {SpeechSynthesisVoice[]} voices
 * @param {"en"|"ko"} lang
 * @returns {{ voice: SpeechSynthesisVoice|null, female: boolean }}
 */
export function pickAssistantVoice(voices, lang = "en") {
  const locale = lang === "ko" ? "ko-kr" : "en-us";
  const preferred = PREFERRED[lang === "ko" ? "ko" : "en"];
  let best = null;
  let bestScore = -Infinity;

  for (const voice of voices || []) {
    const vLang = String(voice.lang || "").toLowerCase().replace("_", "-");
    let score;
    if (vLang === locale) score = 100;
    else if (vLang.startsWith(lang)) score = 60;
    else continue;

    const gender = voiceGender(voice);
    if (gender === "female") score += 40;
    if (gender === "male") score -= 40;
    const tokens = words(voice.name);
    const rank = preferred.findIndex((n) => tokens.includes(n));
    if (rank >= 0) score += 20 - rank;
    if (QUALITY.test(voice.name || "")) score += 8;
    if (voice.default) score += 1;

    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }
  return { voice: best, female: !!best && voiceGender(best) === "female" };
}
