import { statSync } from "node:fs";
import { join } from "node:path";
import english from "./voice/en/timing.json";
import german from "./voice/de/timing.json";

const audio = join(process.cwd(), "public/archive/audio");

for (const [lang, scenes] of Object.entries({ en: english, de: german })) {
  test(`Director Mode has a complete, timed ${lang} soundtrack`, () => {
    expect(scenes).toHaveLength(6);
    scenes.forEach(({ lines, cues, length }, index) => {
      const track = index === 0 ? "intro" : String(index).padStart(2, "0");
      expect(statSync(join(audio, lang, track + ".mp3")).size).toBeGreaterThan(0);
      expect(lines.length).toBeGreaterThan(0);
      expect(cues).toHaveLength(lines.length);
      cues.forEach((cue, n) => {
        expect(cue).toBeGreaterThanOrEqual(0);
        if (n > 0) expect(cue).toBeGreaterThan(cues[n - 1]);
        expect(cue).toBeLessThan(length);
      });
    });
  });
}

test("The shared inhale transition has audio", () => {
  expect(statSync(join(audio, "inhale.mp3")).size).toBeGreaterThan(0);
});
