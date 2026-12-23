// Run with: node --test "tests/web/*.test.js"
const test = require("node:test");
const assert = require("node:assert/strict");
const { UNITS, COURSES } = require("../../web/js/courses.js");
const E = require("../../web/js/engine.js");

const LANGS = Object.keys(COURSES);
const SCRIPT = {
  hi: /[\u0900-\u097F]/, mr: /[\u0900-\u097F]/, sa: /[\u0900-\u097F]/,
  bn: /[\u0980-\u09FF]/, as: /[\u0980-\u09FF]/, pa: /[\u0A00-\u0A7F]/,
  gu: /[\u0A80-\u0AFF]/, or: /[\u0B00-\u0B7F]/, ta: /[\u0B80-\u0BFF]/,
  te: /[\u0C00-\u0C7F]/, kn: /[\u0C80-\u0CFF]/, ml: /[\u0D00-\u0D7F]/,
  ur: /[\u0600-\u06FF]/,
};
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test("every course is complete, in its own script and without duplicates", () => {
  assert.equal(LANGS.length, 13);
  for (const lang of LANGS) {
    for (const unit of UNITS) assert.equal(COURSES[lang][unit.id].length, unit.items.length);
    const items = E.courseItems(lang);
    assert.equal(new Set(items.map((i) => i.text)).size, items.length, lang);
    for (const { text, roman } of items) {
      for (const ch of text.replace(/[\s?؟'\u200c\u200d]/g, "")) {
        assert.match(ch, SCRIPT[lang], `${lang}: ${text}`);
      }
      assert.match(roman, /^[A-Za-zṇ ?]+$/, `${lang}: ${roman}`);
      assert.equal(/[?؟]$/.test(text), /\?$/.test(roman));
    }
  }
});

test("Assamese uses its own letters, not the Bengali ones", () => {
  for (const { text } of E.courseItems("as")) assert.ok(!text.includes("র"), text);
});

test("every lesson has one right answer per question", () => {
  for (const lang of LANGS) {
    for (let u = 0; u < UNITS.length; u++) {
      for (let l = 0; l < 3; l++) {
        const steps = E.lesson(lang, u, l, { rng: seeded(u * 3 + l + 1), canListen: true });
        assert.ok(steps.length >= 7);
        for (const s of steps) {
          if (s.options) {
            const key = s.type === "native" ? "text" : "en";
            assert.equal(s.options.length, 4);
            assert.equal(new Set(s.options.map((o) => o[key])).size, 4);
            assert.equal(s.options.filter((o) => o.id === s.item.id).length, 1);
          }
          if (s.type === "build") {
            const tiles = s.tiles.slice();
            for (const w of s.answer) tiles.splice(tiles.indexOf(w), 1);
            assert.equal(tiles.length, 3);
          }
        }
      }
    }
  }
});

test("no listening questions without a voice", () => {
  for (let l = 0; l < 3; l++) {
    assert.ok(!E.lesson("ta", 1, l).some((s) => s.type === "listen"));
  }
});

test("typed answers", () => {
  const [hello] = E.unitItems("hi", 0);
  assert.equal(E.checkTyped(" Hello! ", hello), "right");
  assert.equal(E.checkTyped("hi", hello), "right");
  assert.equal(E.checkTyped("helo", hello), "typo");
  assert.equal(E.checkTyped("water", hello), "wrong");
  assert.equal(E.checkTyped("", hello), "wrong");
  const house = E.unitItems("hi", 4)[0];
  assert.equal(E.checkTyped("the house", house), "right");
  const lost = E.unitItems("hi", 5)[4];
  assert.equal(E.checkTyped("I dont understand", lost), "right");
});

test("streaks", () => {
  const now = new Date(2026, 2, 1, 0, 30); // 1 March, just after midnight
  assert.equal(E.streak({}, now), 0);
  assert.equal(E.streak({ "2026-03-01": 10 }, now), 1);
  assert.equal(E.streak({ "2026-02-28": 10, "2026-02-27": 5 }, now), 2);
  assert.equal(E.streak({ "2026-02-27": 5 }, now), 0);
});

test("the next stop is the first unfinished one", () => {
  assert.deepEqual(E.nextStop({}), { unit: 0, level: 0 });
  assert.deepEqual(E.nextStop({ "greet-0": 3, "greet-1": 1 }), { unit: 0, level: 2 });
  const all = {};
  UNITS.forEach((_, u) => [0, 1, 2].forEach((l) => (all[E.stopKey(u, l)] = 1)));
  assert.equal(E.nextStop(all), null);
});

test("weakest words come first", () => {
  const items = E.unitItems("hi", 0);
  const stats = {
    "greet-0": { right: 5, wrong: 0, last: 1 },
    "greet-1": { right: 1, wrong: 4, last: 9 },
  };
  assert.deepEqual(E.weakest(items, stats).map((i) => i.id), ["greet-1", "greet-0"]);
});

test("known phrases translate without the server", () => {
  assert.equal(E.lookup("Thank you", "auto", "ta").text, "நன்றி");
  assert.deepEqual(E.lookup("ধন্যবাদ", "bn", "ta").text, "நன்றி");
  assert.equal(E.lookup("where is the station", "en", "hi").text, "स्टेशन कहाँ है?");
  assert.equal(E.lookup("வணக்கம்", "auto", "en").text, "hello");
  assert.equal(E.lookup("quantum physics", "auto", "hi"), null);
});
