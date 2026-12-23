/* Runs a lesson: one question at a time, then the ticket at the end. */
(function () {
  "use strict";
  const E = window.Engine;
  const { h, icon, native, mascot, train, sounds, speech, speakButton, swap, store, calm } = window.UI;

  let keyHandler = null;
  document.addEventListener("keydown", (e) => {
    if (keyHandler && !e.ctrlKey && !e.metaKey && !e.altKey) keyHandler(e);
  });

  /*
    options: { lang, steps, title, hearts (or null for no limit), xp, onExit, onRetry,
               onFinish(mistakes, answers) -> { xp, stars, streak, streakGrew } }
  */
  function run(root, options) {
    const { lang, title } = options;
    const queue = options.steps.slice();
    let hearts = options.hearts;
    let finished = 0;
    let mistakes = 0;
    let ended = false;
    const answers = [];

    const engine = h("div.progress-train", null, train());
    const bar = h("div.progress", {
      role: "progressbar", "aria-label": "Lesson progress", "aria-valuemin": 0,
      "aria-valuemax": 100,
    }, h("div.progress-done"), engine);
    const heartBox = hearts == null ? null : h("div.hearts");
    const stage = h("main.stage", { tabindex: -1 });
    const footer = h("footer.lesson-foot");
    const page = h("div.lesson", null,
      h("header.lesson-head", null,
        h("button.plain", { type: "button", "aria-label": "Leave lesson", onclick: leave }, icon("close")),
        bar, heartBox),
      stage, footer);
    root.replaceChildren(page);
    function drawHearts() {
      if (!heartBox) return;
      heartBox.setAttribute("aria-label", `${hearts} hearts left`);
      heartBox.replaceChildren(icon("heart"), String(hearts));
    }

    function drawProgress() {
      const share = finished / (finished + queue.length);
      bar.style.setProperty("--at", share);
      bar.setAttribute("aria-valuenow", Math.round(share * 100));
    }

    function close() {
      keyHandler = null;
      speech.stop();
    }

    function leave() {
      if (!finished) return exit();
      const box = h("dialog.ask", { "aria-labelledby": "leave-title" },
        mascot("sad"),
        h("h2", { id: "leave-title" }, "Leave this lesson?"),
        h("p", null, "You'll lose your progress in it."),
        h("button.big", { type: "button", onclick: () => box.close() }, "Keep going"),
        h("button.link", { type: "button", onclick: () => { box.close(); exit(); } }, "Leave"));
      box.addEventListener("close", () => box.remove());
      page.append(box);
      box.showModal();
    }

    function exit() {
      close();
      options.onExit();
    }

    /* ---- One question ---- */

    function show() {
      drawProgress();
      const step = queue[0];
      const view = VIEWS[step.type](step);
      const action = h("button.big", { type: "button" }, view.label || "Check");
      let checked = false;

      const setReady = (ready) => { action.disabled = !ready; };
      setReady(!!view.ready);
      view.onReady = setReady;
      view.finish = (wasRight) => grade({ right: wasRight });
      action.onclick = () => (checked ? next() : grade(view.check()));

      function grade(result) {
        if (checked) return;
        if (step.type === "intro") return next();
        checked = true;
        const items = step.items || [step.item];
        if (step.type !== "match") {
          answers.push({ id: items[0].id, right: result.right });
        }
        if (result.right) {
          sounds.right();
        } else {
          sounds.wrong();
          mistakes++;
          queue.push(step); // Comes back at the end until it's right
          if (hearts != null) {
            hearts--;
            drawHearts();
            heartBox.classList.add("hit");
            setTimeout(() => heartBox.classList.remove("hit"), 500);
          }
        }
        view.lock?.(result);
        page.dataset.result = result.right ? "right" : "wrong";
        action.textContent = "Continue";
        action.disabled = false;
        footer.prepend(feedback(step, result));
        action.focus({ preventScroll: true });
      }

      function next() {
        if (ended) return; // A double tap while the last screen fades out
        const wasWrong = page.dataset.result === "wrong";
        delete page.dataset.result;
        queue.shift();
        if (!wasWrong) finished++;
        ended = hearts === 0 || !queue.length;
        if (hearts === 0) return outOfHearts();
        if (!queue.length) return complete();
        show();
      }

      stage.replaceChildren(h("div.step", null,
        step.retry ? h("p.again", null, "Let's try this one again") : null,
        view.el));
      step.retry = true;
      footer.replaceChildren(action);
      stage.scrollTop = 0;
      if (view.focus) view.focus();
      else stage.focus({ preventScroll: true });

      keyHandler = (e) => {
        if (document.querySelector("dialog[open]")) return;
        const typing = e.target.tagName === "INPUT";
        if (e.key === "Enter") {
          // A focused button handles its own Enter, except answer choices
          const own = e.target.closest?.("button");
          if (own && !own.matches(".choice")) return;
          if (!action.disabled) {
            e.preventDefault();
            action.click();
          }
        } else if (!typing && !checked && /^[1-9]$/.test(e.key)) {
          view.pick?.(Number(e.key) - 1);
        }
      };
    }

    const CHEERS = ["Right!", "Nicely done!", "Spot on!", "Yes!", "Shabash!"];
    function feedback(step, { right, typo }) {
      const item = step.item;
      const detail = !item ? null
        : right && !typo ? null
        : h("p", null, typo ? "Check the spelling: " : "Answer: ",
            step.type === "native" || step.type === "build"
              ? [native(item.text, lang, "b"), ` (${item.roman || item.en})`]
              : h("b", null, item.en));
      return h("div.feedback", { role: "status" },
        mascot(right ? "cheer" : "sad"),
        h("div", null,
          h("h2", null, right ? CHEERS[finished % CHEERS.length] : "Not quite"),
          detail));
    }

    /* ---- Question types ---- */

    function bubble(item) {
      return h("div.prompt", null, mascot("think"),
        h("div.bubble", null,
          speakButton(item.text, lang),
          h("div", null,
            native(item.text, lang, "div.word"),
            item.roman && h("div.roman", null, item.roman))));
    }

    function chooser(step, face, key) {
      const view = {};
      let picked = -1;
      const buttons = step.options.map((option, i) =>
        h("button.choice", { type: "button", "aria-pressed": "false", onclick: () => view.pick(i) },
          h("kbd", { "aria-hidden": "true" }, String(i + 1)), face(option)));
      view.pick = (i) => {
        if (!buttons[i] || buttons[i].disabled) return;
        picked = i;
        sounds.tap();
        if (key === "text") speech.speak(step.options[i].text, lang);
        buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
        view.onReady(true);
      };
      view.check = () => ({ right: step.options[picked].id === step.item.id });
      view.lock = () => buttons.forEach((b, i) => {
        b.disabled = true;
        if (step.options[i].id === step.item.id) b.classList.add("is-right");
        else if (i === picked) b.classList.add("is-wrong");
      });
      view.list = h("div.choices", null, buttons);
      return view;
    }

    const nativeFace = (o) => h("span.face", null,
      native(o.text, lang), o.roman && h("small", null, o.roman));
    const englishFace = (o) => h("span.face", null, o.en);

    const VIEWS = {
      intro({ item }) {
        setTimeout(() => speech.speak(item.text, lang), 250);
        return {
          ready: true, label: "Got it", check: () => ({ right: true }),
          el: h("div", null,
            h("h1", null, item.text.includes(" ") ? "New phrase" : "New word"),
            h("div.board", null,
              native(item.text, lang, "div.board-word"),
              h("div.board-roman", null, item.roman),
              h("div.board-en", null, item.en),
              speakButton(item.text, lang)),
          ),
        };
      },
      meaning(step) {
        const view = chooser(step, englishFace, "en");
        view.el = h("div", null, h("h1", null, "What does this mean?"), bubble(step.item), view.list);
        return view;
      },
      native(step) {
        const view = chooser(step, nativeFace, "text");
        view.el = h("div", null, h("h1", null, `How do you say “${step.item.en}”?`), view.list);
        view.list.classList.add("grid");
        return view;
      },
      listen(step) {
        const view = chooser(step, englishFace, "en");
        setTimeout(() => speech.speak(step.item.text, lang), 300);
        view.el = h("div", null, h("h1", null, "What do you hear?"),
          h("div.listen", null, speakButton(step.item.text, lang, "button.round.huge")), view.list);
        return view;
      },
      type(step) {
        const view = {};
        const input = h("input.answer", {
          type: "text", "aria-label": "Your answer in English", placeholder: "Type it in English",
          autocomplete: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "done",
          oninput: () => view.onReady(!!input.value.trim()),
        });
        view.check = () => {
          const result = E.checkTyped(input.value, step.item);
          return { right: result !== "wrong", typo: result === "typo" };
        };
        view.lock = ({ right }) => {
          input.disabled = true;
          input.classList.add(right ? "is-right" : "is-wrong");
        };
        view.focus = () => input.focus({ preventScroll: true });
        view.el = h("div", null, h("h1", null, "What does this mean?"), bubble(step.item), input);
        return view;
      },
      build(step) {
        const view = {};
        const placed = [];
        const direction = { dir: window.Courses.COURSES[lang].rtl ? "rtl" : "ltr", lang };
        const answer = h("div.answer-line", { ...direction, "aria-label": "Your sentence" });
        const bank = h("div.bank", direction, step.tiles.map((text) => {
          const slot = h("span.slot", null);
          const tile = h("button.tile", { type: "button", onclick: () => move(tile, slot) }, text);
          slot.append(tile);
          return slot;
        }));
        function move(tile, slot) {
          const from = tile.getBoundingClientRect();
          const at = placed.indexOf(tile);
          if (at < 0) {
            slot.style.width = `${from.width}px`;
            slot.style.height = `${from.height}px`;
            placed.push(tile);
            answer.append(tile);
            speech.speak(tile.textContent, lang);
          } else {
            placed.splice(at, 1);
            slot.append(tile);
          }
          sounds.tap();
          const to = tile.getBoundingClientRect();
          if (!calm.matches) {
            tile.animate(
              [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: "none" }],
              { duration: 200, easing: "cubic-bezier(.2,.8,.3,1)" });
          }
          view.onReady(placed.length > 0);
        }
        view.pick = (i) => bank.children[i]?.querySelector("button")?.click();
        view.check = () => ({
          right: placed.map((t) => t.textContent).join(" ") === step.answer.join(" "),
        });
        view.lock = ({ right }) => {
          answer.classList.add(right ? "is-right" : "is-wrong");
          page.querySelectorAll(".tile").forEach((t) => (t.disabled = true));
        };
        view.el = h("div", null, h("h1", null, "Build the sentence"),
          h("div.prompt", null, mascot("think"),
            h("div.bubble", null, h("div.word.small", null, step.item.en))),
          answer, bank);
        return view;
      },
      match(step) {
        const view = { check: () => ({ right: true }) };
        let open = null;
        let left = step.items.length;
        const card = (item, side) => {
          const el = h("button.choice", { type: "button", onclick: () => tap(el, item, side) },
            side === "text" ? nativeFace(item) : englishFace(item));
          return el;
        };
        function tap(el, item, side) {
          if (el.classList.contains("bad")) return;
          sounds.tap();
          if (side === "text") speech.speak(item.text, lang);
          if (!open || open.side === side) {
            open?.el.setAttribute("aria-pressed", "false");
            open = open?.el === el ? null : { el, item, side };
            open?.el.setAttribute("aria-pressed", "true");
            return;
          }
          const pair = [open.el, el];
          const right = open.item.id === item.id;
          answers.push({ id: item.id, right });
          if (!right) answers.push({ id: open.item.id, right });
          open = null;
          pair.forEach((b) => b.setAttribute("aria-pressed", "false"));
          if (right) {
            pair.forEach((b) => { b.classList.add("is-right"); b.disabled = true; });
            if (--left === 0) view.finish(true);
            else sounds.right();
          } else {
            sounds.wrong();
            pair.forEach((b) => b.classList.add("bad"));
            setTimeout(() => pair.forEach((b) => b.classList.remove("bad")), 450);
          }
        }
        view.label = "Match them all";
        view.el = h("div", null, h("h1", null, "Tap the matching pairs"),
          h("div.pairs", null,
            h("div", null, E.shuffle(step.items).map((i) => card(i, "text"))),
            h("div", null, E.shuffle(step.items).map((i) => card(i, "en")))));
        return view;
      },
    };

    /* ---- Endings ---- */

    function outOfHearts() {
      close();
      swap(() => root.replaceChildren(h("main.ending", null,
        mascot("sad"),
        h("h1", null, "Out of hearts"),
        h("p", null, "Take a sip and try again. You'll remember more of it this time."),
        h("button.big", { type: "button", onclick: options.onRetry }, "Try again"),
        h("button.link", { type: "button", onclick: options.onExit }, "Back to the map"))));
    }

    function complete() {
      close();
      const correct = answers.filter((a) => a.right).length;
      const accuracy = Math.round((100 * correct) / Math.max(1, answers.length));
      const result = options.onFinish(mistakes, answers);
      sounds.done();
      const stub = (label, value) => h("div", null, h("dt", null, label), h("dd", null, value));
      swap(() => {
        root.replaceChildren(h("main.ending", null,
          confetti(),
          mascot("cheer"),
          h("h1", null, mistakes ? "Lesson complete" : "Perfect lesson!"),
          h("div.ticket", null,
            h("div.ticket-main", null,
              native(window.Courses.COURSES[lang].native, lang, "div.ticket-lang"),
              h("div", null, title),
              result.stars && h("div.stars", { "aria-label": `${result.stars} of 3 stars` },
                [1, 2, 3].map((n) => h(n <= result.stars ? "span.on" : "span", null, icon("star"))))),
            h("dl.ticket-stub", null,
              stub("XP", `+${result.xp}`),
              stub("Accuracy", `${accuracy}%`),
              stub("Streak", `${result.streak} ${result.streak === 1 ? "day" : "days"}`))),
          h("button.big", { type: "button", onclick: options.onExit }, "Continue")));
        root.querySelector(".big").focus({ preventScroll: true });
      });
    }

    function confetti() {
      const colors = ["#ffc61a", "#1d57c4", "#d8342b", "#1a8a4c", "#f58fb0", "#6fc6ee"];
      return h("div.confetti", { "aria-hidden": "true" }, Array.from({ length: 36 }, (_, i) =>
        h("i", { style: {
          left: `${Math.random() * 100}%`,
          background: colors[i % colors.length],
          "animation-delay": `${Math.random() * 0.5}s`,
          "--spin": `${Math.random() * 900 - 450}deg`,
          "--drift": `${Math.random() * 120 - 60}px`,
        } })));
    }

    drawHearts();
    show();
    return { close };
  }

  window.Lesson = { run };
})();
