import { pickAssistantVoice, voiceGender } from "./voiceSelection";

const v = (name, lang, extra = {}) => ({ name, lang, default: false, ...extra });

// Windows desktop voices (David is listed first, as on a default install)
const WINDOWS = [
  v("Microsoft David - English (United States)", "en-US", { default: true }),
  v("Microsoft Zira - English (United States)", "en-US"),
  v("Microsoft Heami - Korean (Korea)", "ko-KR"),
];
// Edge adds online natural voices
const EDGE = [
  ...WINDOWS,
  v("Microsoft Guy Online (Natural) - English (United States)", "en-US"),
  v("Microsoft Aria Online (Natural) - English (United States)", "en-US"),
  v("Microsoft InJoon Online (Natural) - Korean (Korea)", "ko-KR"),
  v("Microsoft SunHi Online (Natural) - Korean (Korea)", "ko-KR"),
];
// Chrome adds Google voices
const CHROME = [
  ...WINDOWS,
  v("Google UK English Male", "en-GB"),
  v("Google US English", "en-US"),
  v("Google 한국의", "ko-KR"),
];

describe("voiceGender", () => {
  test("does not mistake 'Female' for 'Male'", () => {
    expect(voiceGender(v("Google UK English Female", "en-GB"))).toBe("female");
    expect(voiceGender(v("Google UK English Male", "en-GB"))).toBe("male");
  });

  test("recognises common platform voices", () => {
    expect(voiceGender(WINDOWS[0])).toBe("male");
    expect(voiceGender(WINDOWS[1])).toBe("female");
    expect(voiceGender(v("Samantha", "en-US"))).toBe("female");
    expect(voiceGender(v("Yuna", "ko-KR"))).toBe("female");
    expect(voiceGender(v("Korean Korea", "ko-KR"))).toBe("unknown");
  });
});

describe("pickAssistantVoice", () => {
  test("Windows: Zira for English and Heami for Korean, not David", () => {
    expect(pickAssistantVoice(WINDOWS, "en").voice.name).toMatch(/Zira/);
    expect(pickAssistantVoice(WINDOWS, "ko").voice.name).toMatch(/Heami/);
    expect(pickAssistantVoice(WINDOWS, "en").female).toBe(true);
  });

  test("Edge: prefers the natural female voices", () => {
    expect(pickAssistantVoice(EDGE, "en").voice.name).toMatch(/Aria/);
    expect(pickAssistantVoice(EDGE, "ko").voice.name).toMatch(/SunHi/);
  });

  test("Chrome: female Google or Windows voices", () => {
    expect(pickAssistantVoice(CHROME, "en").female).toBe(true);
    expect(pickAssistantVoice(CHROME, "ko").female).toBe(true);
  });

  test("falls back to the best available voice when no female voice exists", () => {
    const result = pickAssistantVoice([WINDOWS[0]], "en");
    expect(result.voice.name).toMatch(/David/);
    expect(result.female).toBe(false);
  });

  test("returns null when no voice matches the language", () => {
    expect(pickAssistantVoice([], "ko").voice).toBeNull();
    expect(pickAssistantVoice([WINDOWS[0]], "ko").voice).toBeNull();
  });
});
