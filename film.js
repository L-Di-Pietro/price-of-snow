/* The film of the tutorial: a window with a video of a good minute, the words of its voice below it, and buttons of its own.

   Nothing of it is loaded before somebody chooses "Watch the video" under the button "Tutorial" (tour.js). Then one of the four films in film/ arrives: for a computer or for a phone, by day or at night.
   open()   builds the window and starts the film. other: the walkthrough, for the case that the film does not arrive
   load()   the film of this hour: if the evening comes in the middle, the dark one goes on at the same second
   draw()   runs with every picture of the screen: line, time, words and notes follow the film
   shut()   silent at once, and the page is as it was. over (tour.js) keeps the entry in the history, so that the back button of a phone closes the film, not the page

   The words stand in film/subtitles.vtt. The first ones of every part have a name there: that makes the holes on the line. src/film.py makes films and words. Without this file and film.css, "Tutorial" leads straight to the walkthrough */
"use strict";

const film = (() => {
  const LONG = 78, slim = matchMedia("(max-width: 1059px)");
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`, whole = text => text.replace(/snow-(?=safe)/g, "$&\u2060");          // whole: a line never ends inside snow-safe
  const sign = (id, says, draws, more = "") => `<button id="${id}" aria-label="${says}" title="${says}"${more}><svg viewBox="0 0 32 32" aria-hidden="true">${draws}</svg></button>`, PLAY = "M9 5.5v21l17-10.5z", PAUSE = "M8.5 6H14v20H8.5zM18 6h5.5v20H18z";
  const LOOK = `<div id="film-box"><h2 id="film-title">How this page works</h2><button class="close sign shut" id="film-shut" aria-label="Close the film"></button>
    <div id="film-stage"><video playsinline disableremoteplayback preload="auto" aria-labelledby="film-title"></video>
      <button id="film-start" hidden aria-label="Start the film"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="${PLAY}"/></svg></button>
      <p id="film-wait" role="status" hidden>The film is on its way …</p>
      <div id="film-lost" hidden><p>The film does not arrive. Is this device online?</p><button class="plain" id="film-walk">Walk through it</button></div>
      <div id="film-end" hidden><button class="plain" id="film-rule">Set your own rule</button><button class="plain" id="film-again">Watch again</button></div></div>
    <p id="film-words"></p>
    <div id="film-foot">${sign("film-play", "Pause", `<path d="${PAUSE}"/>`, " autofocus")}
      <div id="film-line"><i></i><input type="range" id="film-range" min="0" max="${LONG}" step="any" value="0" aria-label="Second of the film"></div>
      <span id="film-time" aria-hidden="true"></span>
      ${sign("film-subtitles", "Subtitles", '<path class="line" d="M4 6.5h24v19H4z"/><path class="on" d="M8 18.5h16v3H8zM8 13.5h9v3H8z"/><path class="line off" d="M4 25.5l24-19"/>', ' aria-pressed="true"')}
      ${sign("film-sound", "Sound", '<path d="M4 12v8h5l7 6V6l-7 6z"/><path class="line on" d="M20.5 12a6 6 0 0 1 0 8M24 8.5a11 11 0 0 1 0 15"/><path class="line off" d="M21 12.5l7 7M28 12.5l-7 7"/>', ' aria-pressed="true"')}</div></div>`;

  let box = null, video, range, off, words, parts, held, since, stood, from, evening, sound = true, reads = true;          // held: while the line is dragged, was the film running? stood: where the page behind it stands. from: where the other film has to go on. sound, reads: whoever does not want sound or subtitles says it only once
  const $ = s => box.querySelector(s), text = (e, says) => { if (e.textContent !== says) e.textContent = says; };

  async function subtitles() {                                               // [{ name, from, to, says }, …]
    const seconds = t => t.split(":").reduce((s, v) => 60 * s + Number(v), 0), blocks = (await (await fetch("film/subtitles.vtt")).text()).trim().split(/\n\n+/).slice(1);
    return blocks.map(b => { const lines = b.split("\n"), name = lines[0].includes("-->") ? null : lines.shift(), [from, to] = lines[0].split(" --> ").map(seconds); return { name, from, to, says: whole(lines.slice(1).join(" ")) }; });
  }

  function open(other) {
    if (box) return;
    box = Object.assign(document.createElement("dialog"), { id: "film", className: slim.matches ? "phone" : "computer", innerHTML: LOOK }); box.setAttribute("aria-labelledby", "film-title");
    [video, range, words, parts, held, since, stood, from] = [$("video"), $("#film-range"), [], [], null, performance.now(), scrollY, null];
    fit(); document.body.append(box); box.showModal(); over.enter(() => shut(null, "back")); choose(); load(); start();
    evening = new MutationObserver(load); evening.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    subtitles().then(all => {
      if (!box) return;
      words = all; parts = all.filter(w => w.name).map((w, i) => i ? w.from : 0);
      $("#film-line i").innerHTML = `<b></b>${parts.map(p => `<u style="left:${(100 * p / LONG).toFixed(2)}%"></u>`).join("")}`;
    }).catch(() => {});                                                      // without its words the film still speaks

    $("#film-shut").onclick = () => shut(); $("#film-play").onclick = video.onclick = turn; $("#film-start").onclick = start; $("#film-again").onclick = () => { video.currentTime = 0; start(); };
    $("#film-walk").onclick = () => shut(other, "next"); $("#film-rule").onclick = () => shut(rule);
    $("#film-sound").onclick = () => { sound = !sound; choose(); }; $("#film-subtitles").onclick = () => { reads = !reads; choose(); };
    range.oninput = () => { held ??= !video.paused || video.ended; video.pause(); const px = LONG / (range.clientWidth - 22), s = Number(range.value); seek(parts.find(p => Math.abs(p - s) < 8 * px) ?? s); };          // close to a hole, it falls into it
    range.onchange = range.onpointerup = range.onpointercancel = () => { if (held) start(); held = null; };
    box.addEventListener("cancel", e => { e.preventDefault(); shut(); }); box.addEventListener("close", () => shut());          // Escape, and the back button where the browser closes the window itself
    let beside = false; box.onpointerdown = e => { beside = e.target === box; }; box.onclick = e => { if (beside && e.target === box) shut(); };          // the dialog covers the whole window, film-box is what one sees of it
    box.onkeydown = key; for (const kind of ["wheel", "touchmove"]) box.addEventListener(kind, e => { if (e.target !== range && !e.ctrlKey && !(e.touches?.length > 1) && !(visualViewport?.scale > 1.01)) e.preventDefault(); }, { passive: false });          // the page behind it stays where it is, but whoever wants to can zoom in
    off = new AbortController(); addEventListener("resize", fit, { signal: off.signal });
    requestAnimationFrame(draw);
  }
  function choose() { video.muted = !sound; $("#film-sound").setAttribute("aria-pressed", sound); $("#film-subtitles").setAttribute("aria-pressed", reads); }
  function load() {
    const file = `film/${box.classList.contains("phone") ? "phone" : "computer"}-${document.documentElement.dataset.theme === "dark" ? "dark" : "light"}.mp4`; if (video.getAttribute("src") === file) return;
    const runs = !video.paused && !video.ended; if (video.currentSrc) { from ??= video.currentTime; video.onloadedmetadata = () => { video.currentTime = from; from = null; }; }
    since = performance.now(); video.src = file; if (runs) start();
  }
  function fit() {                                                           // which layout of film.css: beside for a low window or a phone held sideways, narrow for a phone
    const { clientWidth: w, clientHeight: h } = document.documentElement, beside = box.classList.contains("phone") ? w >= 560 && w > h : w >= 720 && h < 520;
    box.classList.toggle("beside", beside); box.classList.toggle("narrow", !beside && w < 720);
  }
  function start() { $("#film-start").hidden = true; video.play().catch(e => { if (box && e.name === "NotAllowedError") $("#film-start").hidden = false; }); }          // some browsers want one more click before anything makes a sound
  function turn() { if (video.paused) start(); else video.pause(); }
  function seek(s) {
    const over = video.ended; if (over && s >= LONG) return;
    video.currentTime = Math.max(0, Math.min(LONG - .05, s)); range.value = s; if (over && held === null) start();          // back from the end, it goes on
  }
  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const on = e.target === range;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); seek(video.currentTime + (e.key === "ArrowLeft" ? -5 : 5)); }
    else if (e.key === " " && !e.target.matches("button")) { e.preventDefault(); if (!e.repeat) turn(); }
    else if (["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"].includes(e.key) && !on) e.preventDefault();
  }
  function draw(now) {
    if (!box) return;
    requestAnimationFrame(draw);
    const s = held !== null ? Number(range.value) : from ?? video.currentTime, play = $("#film-play"), runs = !video.paused && !video.ended, says = runs ? "Pause" : "Play";
    if (held === null) range.value = s;
    if ($("#film-time").textContent !== `${clock(s)} / ${clock(LONG)}`) { text($("#film-time"), `${clock(s)} / ${clock(LONG)}`); range.setAttribute("aria-valuetext", `${clock(s)} of ${clock(LONG)}`); }
    text($("#film-words"), reads ? words.find(w => s >= w.from && s < w.to)?.says ?? "" : "");
    const done = $("#film-line b"); if (done) { done.style.width = `${100 * s / LONG}%`; [...done.parentElement.querySelectorAll("u")].forEach((u, i) => { u.className = s >= parts[i] - .01 ? "on" : ""; }); }
    if (play.title !== says) { play.title = says; play.setAttribute("aria-label", says); play.querySelector("path").setAttribute("d", runs ? PAUSE : PLAY); }
    if (video.readyState > 2 || video.paused && video.videoWidth) since = now;          // since when has it been waiting for the next picture?
    const lost = Boolean(video.error) || !video.videoWidth && now - since > 12000, waited = now - since > 700;
    $("#film-lost").hidden = !lost; $("#film-wait").hidden = lost || !waited || !$("#film-start").hidden; $("#film-end").hidden = !video.ended;
  }
  function shut(then, how) {                                                 // back: closed by the back button. next: the walkthrough takes its place
    if (!box) return;
    const old = box; box = null; off.abort(); evening.disconnect(); video.pause(); video.removeAttribute("src"); video.load(); old.close(); old.remove();
    scrollTo({ top: stood, behavior: "instant" }); document.getElementById("tutorial").focus({ preventScroll: true });
    const wait = Object.assign(document.createElement("div"), { id: "tour-wait" }); document.body.append(wait); setTimeout(() => wait.remove(), 400);          // the second tap of a double tap would press what lies under the cross
    if (how) then?.(); else over.leave(then);
  }
  function rule() {                                                          // "Set your own rule": the sentence and its slider are in sight, and the keyboard stands on the first number
    const [ticket, says, tuner] = ["#ticket", "#rule", "#ticket .tuner"].map(s => document.querySelector(s).getBoundingClientRect()), high = innerHeight - 76;          // 76: the bar at the lower edge of a phone
    if (tuner.bottom > high) scrollTo({ top: scrollY + (tuner.bottom - ticket.top + 12 > high ? says : ticket).top - 12, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });          // held sideways, a phone shows only the beginning of the sentence
    document.querySelector("#rule [data-k]").focus({ preventScroll: true });
  }
  return { lasts: clock(LONG), open };
})();
