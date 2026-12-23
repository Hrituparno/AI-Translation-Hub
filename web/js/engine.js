/* Lesson rules with no page code, so they can be tested in Node. */
(function (root) {
  "use strict";
  const inNode = typeof module !== "undefined" && module.exports;
  const { UNITS, ACCEPT, COURSES } = inNode ? require("./courses.js") : root.Courses;

  const LEVELS = [
    { name: "New words" },
    { name: "Practice" },
    { name: "From memory" },
  ];
  const HEARTS = 5;

  function shuffle(list, rng = Math.random) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function unitItems(lang, unitIndex) {
    const unit = UNITS[unitIndex];
    return COURSES[lang][unit.id].map(([text, roman], i) => ({
      id: `${unit.id}-${i}`,
      text,
      roman,
      en: unit.items[i],
      accept: ACCEPT[unit.items[i]] || [],
    }));
  }

  function courseItems(lang) {
    return UNITS.flatMap((_, i) => unitItems(lang, i));
  }

  const words = (text) => text.split(/\s+/).filter(Boolean);

  /* ---- Questions ---- */

  // Wrong answers from the same topic come first, since they are harder to rule out
  function choices(item, key, near, all, rng) {
    const seen = new Set([item[key]]);
    const wrong = [];
    for (const other of [...shuffle(near, rng), ...shuffle(all, rng)]) {
      if (wrong.length === 3) break;
      if (seen.has(other[key]) || other.text === item.text || other.en === item.en) continue;
      seen.add(other[key]);
      wrong.push(other);
    }
    return shuffle([item, ...wrong], rng);
  }

  function build(item, all, rng) {
    const answer = words(item.text);
    const spare = shuffle([...new Set(all.flatMap((i) => words(i.text)))], rng)
      .filter((w) => !answer.includes(w))
      .slice(0, 3);
    return { type: "build", item, answer, tiles: shuffle([...answer, ...spare], rng) };
  }

  function lesson(lang, unitIndex, level, { rng = Math.random, canListen = false } = {}) {
    const items = unitItems(lang, unitIndex);
    const all = courseItems(lang);
    const sentences = !!UNITS[unitIndex].sentences;
    const ask = (type, item) => ({
      type,
      item,
      options: choices(item, type === "native" ? "text" : "en", items, all, rng),
    });
    const match = () => ({ type: "match", items: shuffle(items, rng).slice(0, 5) });

    if (level === 0) {
      const steps = [];
      for (let i = 0; i < items.length; i += 2) {
        const [a, b] = items.slice(i, i + 2);
        steps.push({ type: "intro", item: a }, { type: "intro", item: b });
        steps.push(ask("meaning", a), ask("native", b));
      }
      steps.push(match());
      return steps;
    }

    if (level === 1) {
      const order = shuffle(items, rng);
      return [
        ask("meaning", order[0]),
        ask("native", order[1]),
        sentences ? build(order[2], all, rng) : ask(canListen ? "listen" : "meaning", order[2]),
        ask("native", order[3]),
        match(),
        sentences ? build(order[4], all, rng) : ask(canListen ? "listen" : "native", order[4]),
        ask("meaning", order[5]),
        ask("native", order[0]),
      ];
    }

    const order = shuffle(items, rng);
    const earlier = shuffle(
      UNITS.slice(0, unitIndex).flatMap((_, i) => unitItems(lang, i)), rng);
    const recall = (item) =>
      sentences ? build(item, all, rng) : { type: "type", item };
    return [
      recall(order[0]),
      ask("native", order[1]),
      recall(order[2]),
      ...earlier.slice(0, 2).map((i) => ask("native", i)),
      match(),
      recall(order[3]),
      sentences ? { type: "type", item: order[4] } : recall(order[4]),
      ask(canListen ? "listen" : "native", order[5]),
    ];
  }

  // Mixed questions on a given set of items: weak words, or saved phrases
  function practice(items, pool, { rng = Math.random, canListen = false, size = 8 } = {}) {
    const chosen = items.slice(0, size);
    const kinds = canListen ? ["meaning", "native", "listen"] : ["meaning", "native"];
    const steps = shuffle(chosen, rng).map((item, i) => {
      const type = kinds[i % kinds.length];
      return {
        type,
        item,
        options: choices(item, type === "native" ? "text" : "en", items, pool, rng),
      };
    });
    if (chosen.length >= 4) {
      steps.push({ type: "match", items: shuffle(chosen, rng).slice(0, 5) });
    }
    return steps;
  }

  // Seen words in the order they need practice: often wrong first, then oldest
  function weakest(items, stats) {
    return items
      .filter((i) => stats[i.id])
      .map((i) => {
        const { right = 0, wrong = 0, last = 0 } = stats[i.id];
        return { i, score: (wrong + 1) / (right + wrong + 2), last };
      })
      .sort((a, b) => b.score - a.score || a.last - b.last)
      .map((x) => x.i);
  }

  /* ---- Checking typed answers ---- */

  function normalize(text) {
    return text
      .toLowerCase()
      .normalize("NFKC")
      .replace(/['’]/g, "")
      .replace(/[.,!?;:"“”।॥؟۔-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) {
        next[j] = Math.min(
          row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      row = next;
    }
    return row[b.length];
  }

  // Returns "right", "typo" (accepted, but worth pointing out) or "wrong"
  function checkTyped(answer, item) {
    const given = normalize(answer).replace(/^(a|an|the) /, "");
    const wanted = [item.en, ...(item.accept || [])].map(normalize);
    if (wanted.includes(given)) return "right";
    const close = wanted.some((w) => w.length >= 5 && distance(given, w) === 1);
    return close ? "typo" : "wrong";
  }

  /* ---- Progress ---- */

  const stopKey = (unitIndex, level) => `${UNITS[unitIndex].id}-${level}`;

  function nextStop(done) {
    for (let u = 0; u < UNITS.length; u++) {
      for (let l = 0; l < LEVELS.length; l++) {
        if (!done[stopKey(u, l)]) return { unit: u, level: l };
      }
    }
    return null;
  }

  function starsFor(mistakes) {
    return mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
  }

  function dayKey(date) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  // Days in a row with some XP. Today doesn't break a streak until it's over.
  function streak(days, today) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (!days[dayKey(day)]) day.setDate(day.getDate() - 1);
    let count = 0;
    while (days[dayKey(day)]) {
      count++;
      day.setDate(day.getDate() - 1);
    }
    return count;
  }

  /* ---- Phrases that can be translated without the server ---- */

  function lookup(text, from, to) {
    const wanted = normalize(text);
    if (!wanted) return null;
    const sources = from === "auto" ? ["en", ...Object.keys(COURSES)] : [from];
    const target = to === "en" ? null : courseItems(to);
    for (const source of sources) {
      const items = courseItems(source === "en" ? "hi" : source);
      const at = items.findIndex(
        (i) => normalize(source === "en" ? i.en : i.text) === wanted);
      if (at < 0) continue;
      const hit = target ? target[at] : { text: items[at].en, roman: "" };
      return { from: source, text: hit.text, roman: hit.roman };
    }
    return null;
  }

  const api = {
    LEVELS, HEARTS, shuffle, unitItems, courseItems, lesson, practice, weakest,
    normalize, checkTyped, stopKey, nextStop, starsFor, dayKey, streak, lookup,
  };
  if (inNode) module.exports = api;
  else root.Engine = api;
})(typeof self !== "undefined" ? self : this);
