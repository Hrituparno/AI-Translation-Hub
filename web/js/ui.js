/* Shared pieces: saved state, element builder, drawings, sound and speech. */
(function () {
  "use strict";
  const { COURSES } = window.Courses;

  /* ---- Saved state (this browser only) ---- */

  const KEY = "indiatranslate:v1";
  const fresh = () => ({
    lang: null, goal: 30, sound: true, xp: 0,
    days: {},      // "2026-12-23": XP earned that day
    courses: {},   // hi: { done: {"greet-0": stars}, stats: {"greet-1": {right, wrong, last}} }
    phrases: [],   // saved translations, newest first
    recent: [],    // last translations, newest first
    from: "auto", to: null,
  });
  let state = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === "object") state = { ...state, ...saved };
    if (!COURSES[state.lang]) state.lang = null;
  } catch { /* Private browsing or damaged data: start fresh */ }

  const store = {
    get state() { return state; },
    save(change) {
      Object.assign(state, change);
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* full or blocked */ }
    },
    course(lang = state.lang) {
      return (state.courses[lang] ||= { done: {}, stats: {} });
    },
    reset() {
      state = fresh();
      this.save({});
    },
  };

  /* ---- Element builder: text is always set as text, never as HTML ---- */

  function h(spec, props, ...children) {
    const [tag, ...classes] = spec.split(".");
    const el = document.createElement(tag || "div");
    if (classes.length) el.className = classes.join(" ");
    for (const [name, value] of Object.entries(props || {})) {
      if (value == null || value === false) continue;
      if (name.startsWith("on")) el.addEventListener(name.slice(2), value);
      else if (name === "style") {
        for (const [k, v] of Object.entries(value)) el.style.setProperty(k, v);
      } else if (name === "value") el.value = value;
      else el.setAttribute(name, value === true ? "" : value);
    }
    for (const child of children.flat(Infinity)) {
      if (child != null && child !== false) el.append(child);
    }
    return el;
  }

  // For the fixed drawings below only. Never pass it user or server text.
  function svg(markup, className) {
    const box = document.createElement("span");
    box.className = className || "icon";
    box.setAttribute("aria-hidden", "true");
    box.innerHTML = markup;
    return box;
  }

  const native = (text, lang, spec = "span") =>
    h(spec, { lang, dir: COURSES[lang]?.rtl ? "rtl" : "ltr" }, text);

  /* ---- Icons ---- */

  const line = (d) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const solid = (d) => `<svg viewBox="0 0 24 24" fill="currentColor">${d}</svg>`;
  const ICONS = {
    learn: line('<path d="M8 3 5 21M16 3l3 18M7.300 8h9.400M6.500 13h11M5.700 18h12.600"/>'),
    translate: line('<path d="M4 7h13l-3.500-3.500M20 17H7l3.500 3.500"/>'),
    phrases: line('<path d="M6 3h12v18l-6-4.500L6 21z"/>'),
    me: line('<circle cx="12" cy="8" r="4.200"/><path d="M4 21c.8-4.500 4-6.500 8-6.500s7.200 2 8 6.500"/>'),
    close: line('<path d="M5 5l14 14M19 5 5 19"/>'),
    check: line('<path d="M4 12.500 9.500 18 20 6.500"/>'),
    speaker: line('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'),
    copy: line('<rect x="9" y="9" width="11" height="11" rx="2.500"/><path d="M5 15H4V6a2 2 0 0 1 2-2h9v1"/>'),
    trash: line('<path d="M4 7h16M9.500 7V4h5v3M6.500 7l1 13h9l1-13"/>'),
    lock: line('<rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    heart: solid('<path d="M12 21C5 15.500 2.500 12 2.500 8.300 2.500 5.300 4.800 3 7.600 3 9.500 3 11 4 12 5.600 13 4 14.500 3 16.400 3c2.800 0 5.100 2.300 5.100 5.300C21.500 12 19 15.500 12 21z"/>'),
    flame: solid('<path d="M12.500 1.500c.6 4-5.500 6.500-5.500 12a6.300 6.300 0 0 0 12.500.500c0-3-1.500-5-3-6.700-.2 1.700-.9 2.700-2 3.300.6-3.500-.3-7-2-9.100z"/>'),
    bolt: solid('<path d="M13.500 1.500 4 13.500h6.500L9.500 22.500 20 9.500h-7z"/>'),
    star: solid('<path d="m12 2 3 6.500 7 .9-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.9z"/>'),
    down: line('<path d="m5 9 7 7 7-7"/>'),
  };
  const icon = (name) => svg(ICONS[name]);

  /* ---- Cutting, the chai glass ---- */

  const FACES = {
    happy: '<circle cx="48" cy="62" r="4"/><circle cx="72" cy="62" r="4"/><path d="M50 73q10 10 20 0" fill="none" stroke-width="4"/>',
    cheer: '<path d="M43 63q5-7 10 0M67 63q5-7 10 0" fill="none" stroke-width="4"/><path d="M48 71h24q-3 14-12 14t-12-14z"/>',
    think: '<circle cx="51" cy="60" r="4"/><circle cx="75" cy="60" r="4"/><path d="M54 76h13" fill="none" stroke-width="4"/>',
    sad: '<circle cx="48" cy="64" r="4"/><circle cx="72" cy="64" r="4"/><path d="M50 80q10-9 20 0" fill="none" stroke-width="4"/>',
  };
  function mascot(mood = "happy") {
    return svg(
      `<svg viewBox="0 0 120 130">
        <g class="steam" fill="none" stroke="var(--steam)" stroke-width="5" stroke-linecap="round">
          <path d="M46 24q-7-7 0-13t0-10"/><path d="M62 24q-7-7 0-13t0-10"/><path d="M78 24q-7-7 0-13t0-10"/>
        </g>
        <path d="M26 32h68l-9 86q-.6 6-7 6H42q-6.400 0-7-6z" fill="#fff" stroke="#1d1a26" stroke-width="5" stroke-linejoin="round"/>
        <path d="M31.500 44h57l-7.600 71q-.3 3-3.500 3H42.600q-3.200 0-3.500-3z" fill="#c9722f"/>
        <path d="M31.500 44h57l-.9 9q-7 5-14 0t-14 0-14 0-13.200 0z" fill="#e59a55"/>
        <path d="M37 98l1.700 17q.3 3 3.500 3h35.600q3.200 0 3.500-3L83 98l-7.600 8-7.700-8-7.700 8-7.700-8-7.700 8z" fill="#a9561d" opacity=".55"/>
        <g fill="#1d1a26" stroke="#1d1a26" stroke-linecap="round" stroke-linejoin="round" stroke-width="0">${FACES[mood]}</g>
        <circle cx="41" cy="72" r="4.500" fill="#f58fb0" opacity=".8"/><circle cx="79" cy="72" r="4.500" fill="#f58fb0" opacity=".8"/>
      </svg>`, `mascot ${mood}`);
  }

  // The engine that carries Cutting along the track
  function train(mood = "happy") {
    const box = mascot(mood);
    return h("span.train", { "aria-hidden": "true" }, box, svg(
      `<svg viewBox="0 0 150 90">
        <path d="M92 6h16v22H92z" fill="#1d1a26"/>
        <path d="M8 18h50v14h62q22 0 22 26v14H8z" fill="#1d57c4" stroke="#1d1a26" stroke-width="5" stroke-linejoin="round"/>
        <path d="M8 52h134v9H8z" fill="#ffc61a"/>
        <circle cx="130" cy="44" r="5" fill="#fff3c4" stroke="#1d1a26" stroke-width="3"/>
        <g fill="#d8342b" stroke="#1d1a26" stroke-width="5"><circle cx="32" cy="74" r="12"/><circle cx="72" cy="74" r="12"/><circle cx="112" cy="74" r="12"/></g>
      </svg>`, "engine"));
  }

  /* ---- Sound and speech ---- */

  let audio;
  function tone(notes) {
    if (!state.sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      notes.forEach(([freq, at, length = 0.14, type = "triangle"]) => {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const start = audio.currentTime + at;
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        osc.connect(gain).connect(audio.destination);
        osc.start(start);
        osc.stop(start + length + 0.02);
      });
    } catch { /* No audio here */ }
  }
  const sounds = {
    tap: () => tone([[520, 0, 0.05]]),
    right: () => tone([[660, 0], [990, 0.09, 0.2]]),
    wrong: () => tone([[220, 0, 0.16, "sine"], [165, 0.12, 0.26, "sine"]]),
    done: () => tone([[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36, 0.4]]),
  };

  const synth = window.speechSynthesis;
  let voices = [];
  const voiceListeners = new Set();
  const loadVoices = () => {
    voices = synth.getVoices();
    voiceListeners.forEach((fn) => fn());
  };
  if (synth) {
    loadVoices();
    synth.addEventListener?.("voiceschanged", loadVoices);
  }
  const voiceFor = (lang) =>
    voices.find((v) => v.lang.toLowerCase().replace("_", "-").split("-")[0] === lang);
  function speak(text, lang) {
    const voice = synth && voiceFor(lang);
    if (!voice) return;
    synth.cancel();
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.lang = voice.lang;
    line.rate = 0.85;
    synth.speak(line);
  }
  const speech = {
    speak,
    can: (lang) => !!(synth && voiceFor(lang)),
    onVoices: (fn) => voiceListeners.add(fn),
    stop: () => synth?.cancel(),
  };
  const speakButton = (text, lang, spec = "button.round") =>
    speech.can(lang) &&
    h(spec, { type: "button", "aria-label": "Listen", onclick: () => speak(text, lang) },
      icon("speaker"));

  /* ---- Moving between screens ---- */

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  function swap(change) {
    if (document.startViewTransition && !calm.matches && !document.hidden) {
      document.startViewTransition(change);
    } else {
      change();
    }
  }

  const toastBox = document.getElementById("toast");
  let toastTimer;
  function toast(message, action) {
    clearTimeout(toastTimer);
    toastBox.replaceChildren(
      h("span", null, message),
      action ? h("button", {
        type: "button",
        onclick: () => { action.run(); toastBox.classList.remove("show"); },
      }, action.label) : "");
    toastBox.classList.add("show");
    toastTimer = setTimeout(() => toastBox.classList.remove("show"), action ? 6000 : 3000);
  }

  window.UI = {
    store, h, svg, icon, native, mascot, train, sounds, speech, speakButton, swap, toast, calm,
  };
})();
