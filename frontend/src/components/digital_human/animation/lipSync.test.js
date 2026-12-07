import { VISEMES, buildVisemeTimeline, SpeechAnimator } from "./lipSync";

const names = (timeline) => timeline.segments.filter((s) => s.w > 0).map((s) => VISEMES[s.v].slice(7));

describe("buildVisemeTimeline", () => {
  test("decomposes Hangul syllables into initial, vowel and final shapes", () => {
    // 밥 = ㅂ + ㅏ + ㅂ, 물 = ㅁ + ㅜ + ㄹ
    expect(names(buildVisemeTimeline("밥", "ko"))).toEqual(["PP", "aa", "PP"]);
    expect(names(buildVisemeTimeline("물", "ko"))).toEqual(["PP", "U", "nn"]);
    // 아 has a silent initial ㅇ and no final
    expect(names(buildVisemeTimeline("아", "ko"))).toEqual(["aa"]);
    // 와 glides through two shapes
    expect(names(buildVisemeTimeline("와", "ko"))).toEqual(["U", "aa"]);
  });

  test("maps English digraphs and letters", () => {
    expect(names(buildVisemeTimeline("the", "en"))).toEqual(["TH", "E"]);
    expect(names(buildVisemeTimeline("mom", "en"))).toEqual(["PP", "O", "PP"]);
  });

  test("pauses at punctuation and scales with speech rate", () => {
    const slow = buildVisemeTimeline("Hello, world.", "en", 0.5);
    const fast = buildVisemeTimeline("Hello, world.", "en", 1);
    expect(slow.duration).toBeCloseTo(fast.duration * 2, 5);
    expect(slow.segments.some((s) => s.w === 0 && s.d > 0.3)).toBe(true);
  });

  test("charTimes is monotonic and covers the text", () => {
    const text = "안녕하세요, how are you?";
    const { charTimes, duration } = buildVisemeTimeline(text, "ko");
    expect(charTimes).toHaveLength(text.length + 1);
    for (let i = 1; i < charTimes.length; i++) expect(charTimes[i]).toBeGreaterThanOrEqual(charTimes[i - 1]);
    expect(charTimes[text.length]).toBeCloseTo(duration, 5);
  });

  test("handles empty input", () => {
    expect(buildVisemeTimeline("", "en").duration).toBe(0);
    expect(buildVisemeTimeline(null, "ko").segments).toEqual([]);
  });
});

describe("SpeechAnimator", () => {
  let now = 0;
  beforeEach(() => {
    now = 1000;
    jest.spyOn(performance, "now").mockImplementation(() => now);
  });
  afterEach(() => jest.restoreAllMocks());

  test("produces a mouth shape while active and silence after end()", () => {
    const speech = new SpeechAnimator();
    const out = new Float32Array(VISEMES.length);
    speech.begin("Mama", { lang: "en", rate: 1 });
    now += 10;
    expect(speech.sample(out)).toBeGreaterThan(0);
    expect(out[VISEMES.indexOf("viseme_PP")]).toBeGreaterThan(0);
    speech.end();
    expect(speech.sample(out)).toBe(0);
    expect(Array.from(out).every((v) => v === 0)).toBe(true);
  });

  test("word boundaries re-anchor the timeline to the spoken position", () => {
    const speech = new SpeechAnimator();
    const text = "Take your medicine with water";
    speech.begin(text, { lang: "en", rate: 1 });
    now += 2000; // the voice is slower than the estimate
    speech.boundary(text.indexOf("water"));
    const out = new Float32Array(VISEMES.length);
    speech.sample(out);
    // "w" of "water" maps to U
    expect(out[VISEMES.indexOf("viseme_U")]).toBeGreaterThan(0);
  });

  test("keeps articulating if speech outlasts the estimate", () => {
    const speech = new SpeechAnimator();
    const out = new Float32Array(VISEMES.length);
    speech.begin("Hi", { lang: "en", rate: 1 });
    let moving = 0;
    for (let i = 0; i < 20; i++) {
      now += 140;
      if (speech.sample(out) > 0) moving++;
    }
    expect(moving).toBeGreaterThan(10);
  });
});
