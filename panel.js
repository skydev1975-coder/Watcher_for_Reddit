// Watcher for Reddit - on-page settings panel for touch screens and app-style shortcut windows.
// A home-screen shortcut has no browser menu, so this adds a small button that opens your
// mute lists and filters right on the page. A normal desktop browser window never sees it.
(function () {
  "use strict";
  if (window.top !== window || !window.matchMedia) return;
  const mm = q => window.matchMedia(q).matches;
  const appWindow = mm("(display-mode: standalone)") || mm("(display-mode: minimal-ui)") || mm("(display-mode: fullscreen)");
  if (!mm("(pointer: coarse)") && !appWindow) return;

  let S = Object.assign({}, RW.DEFAULTS.settings);
  let M = { subs: [], users: [], words: [] };
  let root = null, ui = {};

  const css = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, Roboto, sans-serif; }
    #fab { position: fixed; right: 12px; bottom: 84px; width: 46px; height: 46px; border-radius: 50%;
      border: 2px solid #fff; background: #d6703a; color: #fff; font-size: 22px; line-height: 1; opacity: .55;
      z-index: 2147483647; display: flex; align-items: center; justify-content: center; padding: 0; }
    #fab:active, #fab.open { opacity: 1; }
    #panel { position: fixed; left: 0; right: 0; bottom: 0; max-height: 80vh; overflow: auto; background: #1c1c1f;
      color: #f2f2f2; border-radius: 16px 16px 0 0; padding: 14px 16px 22px; z-index: 2147483647;
      box-shadow: 0 -6px 24px rgba(0,0,0,.5); }
    #panel[hidden] { display: none; }
    .head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    .head b { font-size: 17px; }
    button { font-size: 16px; }
    .x { background: none; border: 0; color: #f2f2f2; font-size: 26px; padding: 0 6px; }
    .row { display: flex; gap: 8px; margin: 8px 0; }
    input[type=text], input[type=number], select { font-size: 16px; padding: 10px; border-radius: 8px; border: 1px solid #555;
      background: #2a2a2e; color: #fff; min-width: 0; }
    input[type=text] { flex: 1; }
    input[type=number] { width: 90px; }
    .add { background: #d6703a; color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; }
    ul { list-style: none; margin: 8px 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
    li { background: #2f2f34; border-radius: 16px; padding: 6px 6px 6px 12px; display: flex; align-items: center; gap: 6px; font-size: 16px; }
    li button { background: #444; color: #fff; border: 0; border-radius: 50%; width: 26px; height: 26px; line-height: 1; padding: 0; }
    label { display: flex; align-items: center; gap: 10px; font-size: 16px; margin: 10px 0; }
    .hint { color: #9a9aa2; font-size: 14px; margin: 4px 0; }
    .sec { font-weight: 700; font-size: 16px; margin: 14px 0 2px; }
  `;

  const save = () => chrome.storage.local.set({ settings: S, mutes: M });
  const setS = (k, v) => { S[k] = v; save(); };

  async function load() {
    const s = await chrome.storage.local.get(["settings", "mutes"]);
    S = Object.assign({}, RW.DEFAULTS.settings, s.settings);
    M = Object.assign({ subs: [], users: [], words: [] }, s.mutes);
  }

  const KINDS = { subs: { pre: "r/", clean: RW.cleanSub }, users: { pre: "u/", clean: RW.cleanUser }, words: { pre: "", clean: RW.cleanWord } };

  function renderList() {
    ui.list.textContent = "";
    let n = 0;
    for (const kind of ["subs", "users", "words"]) {
      M[kind].forEach(v => {
        n++;
        const li = document.createElement("li");
        const sp = document.createElement("span"); sp.textContent = KINDS[kind].pre + v;
        const b = document.createElement("button"); b.textContent = "\u00d7"; b.setAttribute("aria-label", "Unmute " + v);
        b.onclick = () => { M[kind] = M[kind].filter(x => x !== v); save(); renderList(); };
        li.append(sp, b); ui.list.append(li);
      });
    }
    ui.empty.hidden = n > 0;
  }
  function sync() {
    ui.enabled.checked = S.enabled; ui.mode.value = S.mode === "blur" ? "blur" : "hide";
    ui.hideAds.checked = !!S.hideAds; ui.hideNsfw.checked = !!S.hideNsfw; ui.hideComments.checked = !!S.hideComments;
    if (root.activeElement !== ui.minScore) ui.minScore.value = String(S.minScore || 0);
  }
  function addMute() {
    const kind = ui.kind.value, v = KINDS[kind].clean(ui.input.value);
    if (!v) { ui.msg.textContent = "That doesn't look right. Check the spelling."; return; }
    if (!M[kind].includes(v)) M[kind].push(v);
    ui.msg.textContent = ""; ui.input.value = ""; save(); renderList(); ui.input.focus();
  }

  function build() {
    const host = document.createElement("div"); host.id = "rw-panel-host";
    root = host.attachShadow({ mode: "open" });
    const el = (tag, props, ...kids) => {
      const n = document.createElement(tag);
      Object.entries(props || {}).forEach(([k, v]) => { if (k === "text") n.textContent = v; else n.setAttribute(k, v); });
      kids.forEach(k => n.append(k));
      return n;
    };
    const t = s => document.createTextNode(s);
    const style = el("style"); style.textContent = css;
    const opt = (v, x) => el("option", { value: v, text: x });
    const panel = el("div", { id: "panel", hidden: "" },
      el("div", { class: "head" }, el("b", { text: "Watcher for Reddit" }),
        el("button", { class: "x", id: "close", type: "button", "aria-label": "Close", text: "\u00d7" })),
      el("label", {}, el("input", { type: "checkbox", id: "enabled" }), t(" Watcher on")),
      el("div", { class: "row" },
        el("select", { id: "kind" }, opt("subs", "Subreddit"), opt("users", "User"), opt("words", "Word")),
        el("input", { id: "input", type: "text", placeholder: "e.g. memes", autocomplete: "off", autocapitalize: "off" }),
        el("button", { class: "add", id: "add", type: "button", text: "Mute" })),
      el("p", { class: "hint", id: "msg" }),
      el("ul", { id: "list" }),
      el("p", { class: "hint", id: "empty", text: "Nothing muted." }),
      el("div", { class: "sec", text: "Filters" }),
      el("label", {}, t("When muted "), el("select", { id: "mode" }, opt("hide", "Hide completely"), opt("blur", "Blur (tap to reveal)"))),
      el("label", {}, el("input", { type: "checkbox", id: "hideAds" }), t(" Hide promoted posts")),
      el("label", {}, el("input", { type: "checkbox", id: "hideNsfw" }), t(" Hide NSFW posts")),
      el("label", {}, el("input", { type: "checkbox", id: "hideComments" }), t(" Hide comments from muted users")),
      el("label", {}, t("Hide posts under "), el("input", { type: "number", id: "minScore", min: "0", step: "10" }), t(" upvotes (0 = off)")));
    const fab = el("button", { id: "fab", type: "button", "aria-label": "Watcher for Reddit settings", text: "\u{1F441}\uFE0F" });
    root.append(style, fab, panel);
    const q = id => root.getElementById(id);
    ui = { fab, panel, list: q("list"), empty: q("empty"), msg: q("msg"), kind: q("kind"), input: q("input"),
      enabled: q("enabled"), mode: q("mode"), hideAds: q("hideAds"), hideNsfw: q("hideNsfw"),
      hideComments: q("hideComments"), minScore: q("minScore") };
    const toggle = open => { panel.hidden = !open; fab.classList.toggle("open", open); if (open) sync(); };
    fab.onclick = () => toggle(panel.hidden);
    q("close").onclick = () => toggle(false);
    q("add").onclick = addMute;
    ui.input.addEventListener("keydown", e => { if (e.key === "Enter") addMute(); });
    ui.kind.onchange = () => { ui.input.placeholder = ui.kind.value === "subs" ? "e.g. memes" : ui.kind.value === "users" ? "e.g. spam_account" : "e.g. spoiler"; };
    ui.enabled.onchange = e => setS("enabled", e.target.checked);
    ui.mode.onchange = e => setS("mode", e.target.value);
    ["hideAds", "hideNsfw", "hideComments"].forEach(k => { ui[k].onchange = e => setS(k, e.target.checked); });
    ui.minScore.onchange = e => setS("minScore", Math.max(0, parseInt(e.target.value, 10) || 0));
    (document.body || document.documentElement).appendChild(host);
    renderList();
  }

  async function init() {
    await load();
    if (!document.getElementById("rw-panel-host")) build();
    sync(); renderList();
  }
  chrome.storage.onChanged.addListener(async (ch, area) => {
    if (area !== "local" || !root) return;
    await load(); sync(); renderList();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
