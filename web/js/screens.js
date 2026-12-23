/* The screens around the lessons: map, translator, saved phrases, profile. */
(function () {
  "use strict";
  const { UNITS, COURSES } = window.Courses;
  const E = window.Engine;
  const {
    store, h, svg, icon, native, mascot, train, sounds, speech, speakButton, swap, toast, calm,
  } = window.UI;

  const root = document.getElementById("app");
  const API = (window.API_URL || "").replace(/\/+$/, "");
  const TABS = [
    ["learn", "Learn"], ["translate", "Translate"], ["phrases", "Saved"], ["me", "You"],
  ];
  const languageName = (code) => (code === "en" ? "English" : COURSES[code]?.name || code);
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  let current = "learn";
  let activeLesson = null;

  /* ---- Navigation ---- */

  function go(tab, { replace = false } = {}) {
    if (location.hash !== `#${tab}`) {
      try { history[replace ? "replaceState" : "pushState"](null, "", `#${tab}`); } catch { /* embedded */ }
    }
    swap(() => render(tab));
  }

  function render(tab) {
    activeLesson?.close();
    activeLesson = null;
    if (!store.state.lang) return renderWelcome();
    current = SCREENS[tab] ? tab : "learn";
    root.replaceChildren(
      h("div.shell", null,
        h("nav.tabs", { "aria-label": "Main" }, TABS.map(([id, label]) =>
          h("button", {
            type: "button", "aria-current": id === current ? "page" : null,
            onclick: () => id !== current && go(id),
          }, icon(id), h("span", null, label)))),
        topBar(),
        h("main.screen", { class: `screen screen-${current}` }, SCREENS[current]())));
    if (current === "learn") scrollToTrain();
    else window.scrollTo(0, 0);
  }

  window.addEventListener("popstate", () => swap(() => render(location.hash.slice(1))));

  function topBar() {
    const { lang, xp, days } = store.state;
    const run = E.streak(days, new Date());
    return h("header.top", null,
      h("button.lang", { type: "button", "aria-label": `Learning ${languageName(lang)}. Change language`,
        onclick: () => swap(renderWelcome) },
        native(COURSES[lang].native, lang), icon("down")),
      h(run ? "span.stat.flame" : "span.stat", { "aria-label": `${run} day streak` }, icon("flame"), String(run)),
      h("span.stat.bolt", { "aria-label": `${xp} XP` }, icon("bolt"), String(xp)));
  }

  /* ---- Choosing a language ---- */

  function renderWelcome() {
    const first = !store.state.lang;
    root.replaceChildren(h("main.welcome", null,
      h("section.welcome-top", null,
        h("div.welcome-text", null,
          h("h1", null, first ? "Learn an Indian language, one stop at a time" : "Where to next?"),
          h("p", null, first
            ? "Short lessons, a translator, and a glass of chai for company. Pick a language to start."
            : "Your progress in each language is kept.")),
        h("div.welcome-train", null, train("cheer"))),
      h("div.languages", null, Object.entries(COURSES).map(([code, course]) => {
        const stops = Object.keys(store.state.courses[code]?.done || {}).length;
        return h("button.language", {
          type: "button", "aria-current": code === store.state.lang ? "true" : null,
          onclick: () => {
            sounds.tap();
            store.save({ lang: code, to: code });
            go("learn");
          },
        }, native(course.native, code), h("b", null, course.name),
          stops ? h("small", null, `${stops} of 18 stops`) : null);
      }))));
    window.scrollTo(0, 0);
  }

  /* ---- The map ---- */

  const STOP_X = [[34, 70, 46], [62, 26, 58]];

  function learnScreen() {
    const { lang, goal, days } = store.state;
    const { done, stats } = store.course();
    const at = E.nextStop(done);
    const today = days[E.dayKey(new Date())] || 0;
    const weak = E.weakest(E.courseItems(lang), stats);

    return [
      h("section.today", null,
        h("div", null,
          h("h1", null, today >= goal ? "Goal reached today" : `${goal - today} XP to go today`),
          h("div.meter", { role: "progressbar", "aria-label": "Daily goal", "aria-valuemin": 0,
            "aria-valuemax": goal, "aria-valuenow": Math.min(today, goal) },
            h("i", { style: { width: `${Math.min(100, (100 * today) / goal)}%` } }))),
        weak.length >= 4 && h("button.small", { type: "button", onclick: () => practise(weak) },
          "Practise weak words")),
      UNITS.map((unit, u) => station(unit, u, done, at)),
      h("section.terminus", null, at
        ? h("p", null, "End of the line, for now")
        : [mascot("cheer"), h("h2", null, `You finished ${languageName(lang)}!`),
          h("p", null, "Replay any stop for three stars, or start another language.")]),
    ];
  }

  function station(unit, u, done, at) {
    const { lang } = store.state;
    const sign = COURSES[lang][unit.id][unit.sign][0];
    const xs = STOP_X[u % 2];
    const ys = [120, 245, 370];
    // The track enters and leaves every station at the middle, so they join up
    const d = (u === 0 ? `M${xs[0]} 120 ` : `M50 0 C50 60 ${xs[0]} 60 ${xs[0]} 120 `) +
      `C${xs[0]} 185 ${xs[1]} 180 ${xs[1]} 245 C${xs[1]} 310 ${xs[2]} 305 ${xs[2]} 370 ` +
      (u === UNITS.length - 1 ? "" : `C${xs[2]} 430 50 420 50 470`);
    const stars = E.LEVELS.reduce((n, _, l) => n + (done[E.stopKey(u, l)] || 0), 0);

    return h(`section.station.band-${u}`, { "aria-labelledby": `unit-${u}` },
      h("div.sign", null,
        native(sign, lang, "div.sign-native"),
        h("h2", { id: `unit-${u}` }, unit.title),
        h("small", null, `${stars} of 9 stars`)),
      h("div.line", null,
        svg(`<svg viewBox="0 0 100 470" preserveAspectRatio="none">
          <path class="sleepers" d="${d}"/><path class="rails" d="${d}"/><path class="gap" d="${d}"/><path class="sleepers inner" d="${d}"/>
        </svg>`, "track"),
        E.LEVELS.map((level, l) => {
          const key = E.stopKey(u, l);
          const here = at && at.unit === u && at.level === l;
          const locked = !done[key] && !here;
          return h("div.stop", { style: { left: `${xs[l]}%`, top: `${ys[l]}px` } },
            here && train(),
            h(`button.dot${here ? ".here" : ""}${locked ? ".locked" : ""}`, {
              type: "button",
              "aria-label": `${unit.title}: ${level.name}${locked ? " (locked)" : done[key] ? `, ${done[key]} of 3 stars` : ""}`,
              onclick: () => locked
                ? toast("Finish the stops before this one first.")
                : startStop(u, l),
            }, icon(locked ? "lock" : done[key] ? "check" : "star")),
            h("div.stop-name", null, here ? h("b", null, "Start") : null, h("span.name", null, level.name),
              done[key] ? h("span.stars", { "aria-hidden": "true" }, [1, 2, 3].map((n) =>
                h(n <= done[key] ? "span.on" : "span", null, icon("star")))) : null));
        })));
  }

  function scrollToTrain() {
    const here = root.querySelector(".dot.here");
    if (!here || (store.course().done["greet-0"] === undefined)) return window.scrollTo(0, 0);
    here.scrollIntoView({ block: "center", behavior: "instant" });
  }

  /* ---- Lessons ---- */

  function openLesson(options) {
    try { history.pushState(null, "", "#lesson"); } catch { /* embedded */ }
    const exit = (tab) => go(tab || current, { replace: true });
    swap(() => {
      window.scrollTo(0, 0);
      activeLesson = window.Lesson.run(root, { ...options, onExit: () => exit(options.back) });
    });
  }

  function reward(xp, answers) {
    const { state } = store;
    const { stats } = store.course();
    const now = Date.now();
    for (const { id, right } of answers) {
      if (id.startsWith("saved-")) continue;
      const s = (stats[id] ||= { right: 0, wrong: 0, last: 0 });
      s[right ? "right" : "wrong"]++;
      s.last = now;
    }
    const day = E.dayKey(new Date());
    state.days[day] = (state.days[day] || 0) + xp;
    store.save({ xp: state.xp + xp });
    return { xp, streak: E.streak(state.days, new Date()) };
  }

  function startStop(u, l) {
    const { lang } = store.state;
    openLesson({
      lang, back: "learn",
      title: `${UNITS[u].title}: ${E.LEVELS[l].name}`,
      hearts: E.HEARTS,
      steps: E.lesson(lang, u, l, { canListen: speech.can(lang) }),
      onRetry: () => { startStop(u, l); },
      onFinish(mistakes, answers) {
        const stars = E.starsFor(mistakes);
        const { done } = store.course();
        const key = E.stopKey(u, l);
        done[key] = Math.max(done[key] || 0, stars);
        return { stars, ...reward(10 + (mistakes ? 0 : 5), answers) };
      },
    });
  }

  function practise(items, { lang = store.state.lang, back = "learn", title = "Practice" } = {}) {
    openLesson({
      lang, back, title, hearts: null,
      steps: E.practice(items, E.courseItems(lang), { canListen: speech.can(lang) }),
      onFinish: (_, answers) => reward(10, answers),
    });
  }

  /* ---- Translator ---- */

  // Known after the first check: true, false (server up, can't translate) or null (no server)
  let serverCanTranslate;
  let draft = "";
  let request = null;

  async function checkServer() {
    try {
      const response = await fetch(`${API}/health`, { signal: AbortSignal.timeout(70000) });
      const health = await response.json();
      serverCanTranslate = !!health.translator_available;
    } catch {
      serverCanTranslate = null;
    }
  }

  const MAX = 5000;
  const STARTERS = ["Where is the station?", "How much is this?", "I need water", "Thank you"];

  function translateScreen() {
    const { state } = store;
    let to = state.to || state.lang;
    let from = state.from;
    const option = (code, label) => h("option", { value: code }, label || languageName(code));
    const codes = ["en", ...Object.keys(COURSES)];

    const fromSelect = h("select", { id: "from", "aria-label": "From", onchange: () => setPair(fromSelect.value, to) },
      option("auto", "Auto-detect"), codes.map((c) => option(c)));
    const toSelect = h("select", { id: "to", "aria-label": "To", onchange: () => setPair(from, toSelect.value) },
      codes.map((c) => option(c)));
    const input = h("textarea", {
      id: "source-text", maxlength: MAX, rows: 3, dir: "auto", placeholder: "Type or paste something",
      "aria-label": "Text to translate",
      oninput: () => { draft = input.value; fit(); },
      onkeydown: (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); } },
    });
    input.value = draft;
    const count = h("small.count");
    const clear = h("button.link", { type: "button", onclick: () => {
      cancel(); input.value = draft = ""; result.replaceChildren(); fit(); input.focus();
    } }, "Clear");
    const button = h("button.big", { type: "submit" }, "Translate");
    const result = h("div.result", { "aria-live": "polite" });
    const recent = h("section.recent");
    const notice = h("p.notice");

    function setPair(a, b) {
      from = a;
      to = b;
      store.save({ from, to });
      fromSelect.value = from;
      toSelect.value = to;
    }

    function fit() {
      input.style.height = "auto";
      input.style.height = `${input.scrollHeight}px`;
      count.textContent = input.value.length > MAX * 0.8 ? `${input.value.length} of ${MAX}` : "";
      clear.hidden = !input.value;
      if (!request) button.disabled = !input.value.trim();
    }

    let lastResult = null;
    function flip() {
      const source = from === "auto" ? lastResult?.from || (to === "en" ? state.lang : "en") : from;
      const text = lastResult?.text;
      sounds.tap();
      cancel();
      setPair(to, source);
      if (text) {
        input.value = draft = text;
        lastResult = null;
        result.replaceChildren();
      }
      fit();
    }

    function cancel() {
      request?.abort();
      request = null;
      button.textContent = "Translate";
      button.classList.remove("busy");
    }

    async function submit() {
      if (request) { cancel(); result.replaceChildren(); return fit(); }
      const text = input.value.trim();
      if (!text) return;

      const known = E.lookup(text, from, to);
      if (known && known.from !== to) return showResult({ ...known, source: text, to, known: true });
      if (from === to) {
        return showProblem("Pick two different languages.");
      }

      const mine = (request = new AbortController());
      button.textContent = "Cancel";
      button.classList.add("busy");
      result.replaceChildren(h("div.waiting", null, mascot("think"), h("p", null, "Translating…")));
      const slow = setTimeout(() => {
        result.querySelector("p")?.replaceChildren(
          "Still working. The first translation takes longer while the server loads its model.");
      }, 6000);
      const limit = setTimeout(() => mine.abort("timeout"), 180000);
      try {
        const response = await fetch(`${API}/translate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, source_lang: from === "auto" ? null : from, target_lang: to }),
          signal: mine.signal,
        });
        const body = await response.json().catch(() => ({}));
        if (mine !== request) return;
        if (!response.ok || !body.translated_text) {
          throw Object.assign(new Error(), {
            shown: typeof body.detail === "string" ? body.detail : "The server couldn't translate that. Try again.",
          });
        }
        if (body.method === "no_translation_needed") {
          showProblem(`That's already in ${languageName(to)}. Pick another language to translate it to.`);
        } else {
          showResult({ from: body.source_lang, text: body.translated_text, source: text, to });
        }
      } catch (e) {
        if (mine !== request) return; // Cancelled by the person
        showProblem(e.shown || (mine.signal.reason === "timeout"
          ? "That took too long. Try a shorter text."
          : "Can't reach the translation server. Check your connection and try again."), true);
      } finally {
        clearTimeout(slow);
        clearTimeout(limit);
        if (mine === request) { cancel(); fit(); }
      }
    }

    function showProblem(message, offerPhrases) {
      result.replaceChildren(h("div.problem", { role: "alert" }, mascot("sad"),
        h("div", null, h("p", null, message),
          offerPhrases && h("p", null, "Lesson phrases still translate without the server."))));
    }

    function showResult(r) {
      lastResult = r;
      const entry = { source: r.source, text: r.text, roman: r.roman || "", from: r.from, to: r.to };
      const same = (p) => p.source === entry.source && p.to === entry.to && p.text === entry.text;
      store.save({ recent: [entry, ...state.recent.filter((p) => !same(p))].slice(0, 8) });

      const save = h("button.small", { type: "button", onclick: () => {
        const saved = store.state.phrases.some(same);
        store.save({ phrases: saved
          ? store.state.phrases.filter((p) => !same(p))
          : [{ ...entry, id: `saved-${Date.now()}` }, ...store.state.phrases] });
        sounds.tap();
        drawSave();
      } });
      const drawSave = () => {
        const saved = store.state.phrases.some(same);
        save.replaceChildren(icon("phrases"), saved ? "Saved" : "Save");
        save.setAttribute("aria-pressed", String(saved));
      };
      drawSave();
      const copy = h("button.small", { type: "button", onclick: async () => {
        try {
          await navigator.clipboard.writeText(r.text);
          toast("Copied");
        } catch {
          toast("Couldn't copy. Select the text instead.");
        }
      } }, icon("copy"), "Copy");

      result.replaceChildren(h("div.board.result-board", null,
        h("small", null, `${languageName(r.from)} to ${languageName(r.to)}`),
        native(r.text, r.to, "div.result-text"),
        r.roman && h("div.board-roman", null, r.roman),
        h("div.actions", null, speakButton(r.text, r.to, "button.round.dark"), copy, save),
        h("small", null, r.known
          ? "From the lesson phrases"
          : "Translated by AI, so check anything important")));
      drawRecent();
      result.scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" });
    }

    function drawRecent() {
      const items = store.state.recent;
      if (!items.length) {
        recent.replaceChildren(h("h2", null, "Try one of these"),
          h("div.chips", null, STARTERS.map((text) =>
            h("button.chip", { type: "button", onclick: () => {
              if (to === "en") setPair("en", state.lang);
              else setPair("auto", to);
              input.value = draft = text;
              fit();
              submit();
            } }, text))));
        return;
      }
      recent.replaceChildren(
        h("div.row", null, h("h2", null, "Recent"),
          h("button.link", { type: "button", onclick: () => { store.save({ recent: [] }); drawRecent(); } }, "Clear recent")),
        h("ul.list", null, items.map((p) => h("li", null,
          h("button.entry", { type: "button", onclick: () => {
            cancel();
            setPair(p.from, p.to);
            input.value = draft = p.source;
            fit();
            showResult({ ...p, known: !!E.lookup(p.source, p.from, p.to) });
          } }, native(p.source, p.from), native(p.text, p.to, "b"))))));
    }

    function drawNotice() {
      notice.hidden = serverCanTranslate !== false && serverCanTranslate !== null;
      notice.textContent = serverCanTranslate === false
        ? "This server is too small to run the AI model, so only lesson phrases can be translated here."
        : "The translation server isn't answering, so only lesson phrases can be translated right now.";
    }

    setPair(from, to);
    drawRecent();
    drawNotice();
    if (!serverCanTranslate) checkServer().then(drawNotice);
    requestAnimationFrame(fit);

    return [
      h("h1", null, "Translate"),
      notice,
      h("form.translator", { onsubmit: (e) => { e.preventDefault(); submit(); } },
        h("div.pair", null, fromSelect,
          h("button.round", { type: "button", "aria-label": "Swap languages", onclick: flip }, icon("translate")),
          toSelect),
        h("div.paper", null, input, h("div.row", null, count, clear)),
        button),
      result, recent,
    ];
  }

  /* ---- Saved phrases ---- */

  function phrasesScreen() {
    const { phrases } = store.state;
    if (!phrases.length) {
      return h("div.empty", null, mascot("think"),
        h("h1", null, "No saved phrases yet"),
        h("p", null, "Save a translation and it turns into a card you can practise here."),
        h("button.big", { type: "button", onclick: () => go("translate") }, "Translate something"));
    }

    const byLang = {};
    for (const p of phrases) {
      const lang = p.to === "en" ? p.from : p.to;
      (byLang[lang] ||= []).push(p);
    }
    const remove = (phrase) => {
      const before = store.state.phrases;
      store.save({ phrases: before.filter((p) => p !== phrase) });
      swap(() => render("phrases"));
      toast("Phrase removed", { label: "Undo", run: () => {
        store.save({ phrases: before });
        if (current === "phrases" && !activeLesson) swap(() => render("phrases"));
      } });
    };

    return [
      h("h1", null, "Saved phrases"),
      Object.entries(byLang).map(([lang, list]) => h("section", null,
        h("div.row", null, h("h2", null, languageName(lang)),
          h("button.small", { type: "button", onclick: () => practise(
            E.shuffle(list).map((p) => p.to === "en"
              ? { id: p.id, text: p.source, roman: "", en: p.text }
              : { id: p.id, text: p.text, roman: p.roman, en: p.source }),
            { lang, back: "phrases", title: "Saved phrases" }) }, "Practise")),
        h("ul.list", null, list.map((p) => h("li.saved", null,
          h("div", null, native(p.text, p.to, "b"),
            p.roman && h("span.roman", null, p.roman), native(p.source, p.from)),
          speakButton(p.text, p.to),
          h("button.plain", { type: "button", "aria-label": `Remove ${p.text}`, onclick: () => remove(p) },
            icon("trash"))))))),
    ];
  }

  /* ---- Profile ---- */

  function meScreen() {
    const { state } = store;
    const now = new Date();
    const run = E.streak(state.days, now);
    const learned = Object.values(state.courses).reduce((n, c) =>
      n + Object.values(c.stats).filter((s) => s.right > 0).length, 0);
    const stops = Object.values(state.courses).reduce((n, c) => n + Object.keys(c.done).length, 0);
    const week = Array.from({ length: 7 }, (_, i) => {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
      return { day, xp: state.days[E.dayKey(day)] || 0 };
    });
    const most = Math.max(state.goal, ...week.map((d) => d.xp));
    const number = (value, label) => h("div", null, h("b", null, String(value)), label);

    const reset = h("dialog.ask", { "aria-labelledby": "reset-title" },
      mascot("sad"), h("h2", { id: "reset-title" }, "Erase everything?"),
      h("p", null, "This removes your XP, streak, stars and saved phrases from this browser. It can't be undone."),
      h("button.big", { type: "button", onclick: () => reset.close() }, "Keep my progress"),
      h("button.link.danger", { type: "button", onclick: () => {
        reset.close();
        store.reset();
        go("learn");
      } }, "Erase everything"));

    const sound = h("button.switch", { type: "button", role: "switch", id: "sound",
      "aria-checked": String(state.sound), "aria-labelledby": "sound-label",
      onclick: () => {
        store.save({ sound: !state.sound });
        sound.setAttribute("aria-checked", String(state.sound));
        sounds.tap();
      } }, h("i"));

    return [
      h("section.streak-card", null, mascot(run ? "cheer" : "happy"),
        h("div", null,
          h("h1", null, run ? `${run}-day streak` : "Start a streak"),
          h("p", null, state.days[E.dayKey(now)]
            ? "You've practised today. See you tomorrow."
            : run ? "Finish one lesson today to keep it going." : "Finish one lesson today to begin."))),
      h("section.numbers", null,
        number(state.xp, "XP in all"), number(learned, "words and phrases known"), number(stops, "stops finished")),
      h("section", null, h("h2", null, "This week"),
        h("div.week", { role: "img", "aria-label": week.map((d) =>
          `${d.day.toLocaleDateString("en", { weekday: "long" })}: ${d.xp} XP`).join(", ") },
          week.map((d) => h("div", null,
            h("small", null, d.xp ? String(d.xp) : ""),
            h("i", { class: d.xp >= state.goal ? "met" : null, style: { height: `${(110 * d.xp) / most}px` } }),
            d.day.toLocaleDateString("en", { weekday: "short" }))))),
      h("section", null, h("h2", null, "Settings"),
        h("div.setting", null, h("span", { id: "goal-label" }, "Daily goal"),
          h("div.goals", { role: "group", "aria-labelledby": "goal-label" }, [10, 30, 50].map((goal) =>
            h("button", { type: "button", "aria-pressed": String(state.goal === goal),
              onclick: () => { store.save({ goal }); swap(() => render("me")); } }, `${goal} XP`)))),
        h("div.setting", null, h("span", { id: "sound-label" }, "Sound effects"), sound),
        h("div.setting", null, h("span", null, `Learning ${languageName(state.lang)}`),
          h("button.small", { type: "button", onclick: () => swap(renderWelcome) }, "Change")),
        !speech.can(state.lang) && h("p.quiet", null,
          `This device has no ${languageName(state.lang)} voice, so listening questions are left out. You may be able to add one in its text-to-speech settings.`),
        h("p.quiet", null, "Progress is saved in this browser only."),
        h("button.link.danger", { type: "button", onclick: () => reset.showModal() }, "Erase my progress"),
        reset),
    ];
  }

  const SCREENS = { learn: learnScreen, translate: translateScreen, phrases: phrasesScreen, me: meScreen };

  render(location.hash.slice(1));
})();
