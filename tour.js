/* The tutorial. The part that is explained stands in the light and works, the rest of the page lies in the shadow.

   It starts only with a click on "Tutorial", and nothing is remembered: no cookie, no start by itself.
   WALK     the steps: what is lit, what the card says, what to try, and what the card answers. Every number is read from the page
   go()     to another step. Each one starts from the experts' rule, so that words and picture always fit
   look()   runs with every picture of the screen: the light follows its part, and a page that was scrolled away comes back
   end()    the reader's own view is back: rule, places, arrows, and where the page stood

   It uses app.js (state, set, log, map, wall), and app.js does not know about it: without tour.js, tour.css and three lines in index.html it is gone */
"use strict";

{
  const slim = matchMedia("(max-width: 1059px)"), flat = matchMedia("(max-width: 1059px) and (max-height: 480px)"), button = $("#tutorial"), bar = $("#bar");          // slim: one column, the card lies at the lower edge. flat: a phone held sideways
  const GAP = 12, EXAMPLE = { days: 80, active: "days", tab: "days" };       // room around the light. EXAMPLE: whoever only clicks "Next" also finds something that the arrow can take back
  const first = () => ({ ...unpack("").patch, all: false, unfold: [] });     // the page as it opens

  /* ---- what the card can say about a change */
  const number = k => `${{ from: "from ", to: "to " }[k] ?? ""}${PARAMS[k].say(value(k))}${k === "of10" ? " winters" : ""}`, other_ = (...keys) => keys.some(k => state[k] !== WHOLE[k]);
  const big = text => text && text[0].toUpperCase() + text.slice(1), news = () => big([...Object.keys(EXPERTS).filter(k => state[k] !== EXPERTS[k]).map(number), ...(other_("then0", "then1", "now0", "now1") ? [`${years("then")} and ${years("now")}`] : []), ...(other_("low", "high") ? [`${metres(state.low)} to ${metres(state.high)} m`] : [])].join(", "));
  const safe = R => `${R.now ? some(R.now) : "no place"} ${R.now > 1 ? "are" : "is"} snow-safe today`, gaps = R => R.within - R.all;
  const why = R => [state.days !== days() && `Only ${some(days(), "day fits", "days fit")} between these dates.`, gaps(R) && `${some(gaps(R))} ${gaps(R) > 1 ? "are" : "is"} not counted: too many gaps.`].filter(Boolean).map(t => ` ${t}`).join("");          // the reason, if a number changes that the reader has not touched
  const both = R => news() && [news(), `${R.then || "no"} snow-safe ${R.then > 1 ? "places" : "place"} then, ${R.now || "none"} ${today()}.${why(R)}`];
  const judged = R => news() && [news(), `${safe(R)}${R.now === usual ? ", as by the experts’ rule." : `. By the experts’ rule it is ${usual}.`}${why(R)}`];
  const rows = n => $$("#groups > .group:not([hidden])").slice(0, n).flatMap(g => $$(":scope > h3, .sum, .row", g)), land = () => size.slim ? "#map" : "#map, .land .find";          // on a wide map lies the list of places

  /* light: parts from the most important to the least. As many are lit as fit beside the card. low: if not even the first one fits, its lower end is in sight */
  const WALK = [
    { name: "rule", ticket: true, low: true, light: ["#rule, #ticket .tuner", "#whose", "#ticket .above", "#ticket .rule"], title: "You set the rule",
      says: () => `The filled boxes are the numbers of the rule. Choose one: it turns yellow, and the slider changes it.${mine.own ? " Your own choices come back at the end." : ""}`,
      ask: () => { const k = flat.matches ? "of10" : "days"; return `choose “${PARAMS[k].say(EXPERTS[k])}” and drag the slider.`; }, done: judged },          // held sideways, only the end of the sentence is in sight
    { name: "answer", ticket: true, start: EXAMPLE, light: [".ticket .pair, .ticket .said", "[data-of]", ".ticket .answer"], title: "The answer, then and now",
      says: () => `The big numbers: how many places were snow-safe in ${years("then")}, and how many are today. The arrows undo a change, or redo it.`,
      ask: () => example ? `we have set ${number("days")} instead of ${EXPERTS.days}. Undo it with the left arrow.` : "undo your change with the left arrow.",
      done: R => log.next.length && [big(`${number(state.active)} again`), `${safe(R)}.`] },
    { name: "bar", slim: true, at: ".where", light: ["#bar"], title: "The answer stays with you",
      says: "When you scroll on, this bar stays in sight. It shows both numbers, and you can change the rule here too.",
      ask: () => "choose “Change the rule”.", done: R => judged(R) || !$("#bar-more").hidden && ["Here they are", "the same five numbers, with their slider."] },
    { name: "map", light: () => [land(), "#map-title button"], title: "Where are these places?",
      says: "Every dot is a place. Blue is still snow-safe, orange no longer, grey neither then nor now.",
      ask: () => "choose a dot.", done: R => map.chosen && state.place !== null && [`${PLACES[state.place].name}, ${metres(PLACES[state.place].altitude)} m`, `${SAY(R.places[state.place].state)}.`] },
    { name: "heights", light: () => ["#heights", land(), "#map-title button"], title: "Only some altitudes",
      says: "This strip shows how high every place lies. Its thick line marks the altitudes that count.",
      ask: () => "drag an end of the line.", done: both },
    { name: "list", most: 520, light: () => ["#years", ...rows(2)], title: "Every winter since 1961",
      says: "One row is one place, one bar one winter: blue was good, grey was not. The numbers: good winters of ten, then and now.",
      ask: () => "drag an end of a thick line, to compare other years.", done: both },
    { name: "order", most: 520, light: () => [".wall-head .switch", "#years", ...rows(9)], title: "Put the list in order",
      says: "Group the places by altitude, or sort them by change: which lost the most good winters? The bars can also show the days of snow.",
      ask: () => "sort by “change”.",
      done: () => {
        const top = PLACES[wall.order[0]].name, [then, now] = ["past", "current"].map(k => wall.cells[wall.order[0]][k].textContent), list = { change: [`${top} lost the most`, `from ${then} good winters of ten to ${now}.`], name: ["From A to Z", `${top} stands on top.`], altitude: ["By altitude", "the higher a blue bar, the more places had a good winter."] }[state.sort], bars = `the higher a bar, the more days with at least ${state.cm} cm.`;
        return state.show === "good" ? list : ["Days of snow", bars];
      } },
    { name: "place", low: true, start: () => ({ open: true, place: PLACES.findIndex(d => d.code === "SIA") }), light: ["#days-as, #days, #per-winter", "#days-help", "#verdict, #note", "#verdict-title", "#place", ".row[aria-expanded=true]"], title: "One place, day by day",
      says: () => `Every place in the list opens like this, here ${PLACES[state.place].name}. Each column is a winter, and each mark in it a day with enough snow.`,
      ask: () => "choose a winter.",
      done: R => {
        const i = state.place * W + state.winter - T.winters[0];
        if (news()) return [news(), `${$("#verdict-title").textContent}.`];
        if (state.view === "trend") return ["Days per winter", "one column is one winter, as high as its number of days."];
        return state.winter !== T.winters[1] && [`Winter ${season(state.winter)}`, R.counts[i] ? `${some(R.deep[i], "day", "days")} with at least ${state.cm} cm.` : "not measured well enough."];
      } },
    { name: "whatif", low: true, light: ["#outlook, #windows, #field, #field-key", "#field-for", "#whatif-says", ".tabs", "#whatif-title"], title: "What about other rules?",
      says: () => state.tab === "both" ? "The chart tries every snow depth with every number of days. Each point is a rule." : state.tab === "years" ? "The chart tries every ten winters in a row and counts the snow-safe places."
        : `The chart tries every ${{ cm: "snow depth", days: "number of days", from: "first day", to: "last day", of10: "number of good winters" }[state.tab]} and counts the snow-safe places, then and now.`,
      ask: () => "drag across the chart.", done: both },
    { name: "keep", light: [".keep"], title: "Keep what you found", says: "Copy a link to your view, or save a table or a picture. Now it is your turn: the page is as it was before the tutorial." },
  ];
  const SNUG = "#bar, #rule, #whose, #years, #place, .switch, .row, .said";          // parts with some room of their own at the edge: a margin of the light would show a slice of their neighbour
  const REST = "#experts, #shut, #every-rule, #see, #fair, #map-title button";          // these lead to another part of the page: during the tutorial they rest
  const steps = () => WALK.filter(s => !s.slim || slim.matches), said = what => typeof what === "function" ? what() : what, whole = text => text.replace(/\d–(?=\d)|snow-(?=safe)/g, "$&\u2060");          // whole: a line never ends inside 1961–90 or snow-safe

  let mine = null, step = null, next = null, example = false, usual = 0;     // mine: the reader's own view. step: what is shown. next: what comes with the next picture
  let card, light, lit = [], dark = new Set(), from = [0, 0, 0, 0], since = 0, went = 0, quiet = 0, scrolled = 0, fingers = 0, mouse = false, stood = "", off;

  /* ---- start, one step to another, end */
  function begin() {
    if (mine || state.busy || performance.now() < quiet) return;
    if (frame) return void requestAnimationFrame(begin);                     // a change is just being drawn
    address();                                                               // what the reader changed a moment ago belongs into the address, then it rests until the end
    mine = { state: { ...state }, chosen: map.chosen, kept: wall.kept, log: { past: [...log.past], next: [...log.next], at: log.at }, y: scrollY, own: location.hash.length > 1, at: location.href };          // own: what differs from the start stands in the address
    history.pushState(null, "");                                             // one entry more: the back button of a phone leaves the tutorial, not the page
    light = Object.assign(document.createElement("div"), { id: "tour-light" });
    card = Object.assign(document.createElement("section"), { id: "tour-card", innerHTML: `<button class="close sign shut" id="tour-end" aria-label="End the tutorial"></button><div id="tour-text" aria-live="polite"><h2 id="tour-title"></h2><p id="tour-says"></p><p id="tour-try"></p></div>
      <div id="tour-holes" aria-hidden="true"></div><div id="tour-foot"><button class="link" id="tour-back">Back</button><span id="tour-count"></span><button class="plain" id="tour-next"></button></div>` });
    card.setAttribute("role", "dialog"); card.setAttribute("aria-labelledby", "tour-title tour-count"); card.setAttribute("aria-describedby", "tour-says");
    document.body.append(light, card);
    $("#tour-end").onclick = () => end(); $("#tour-back").onclick = () => move(-1); $("#tour-next").onclick = () => move(1);
    off = new AbortController(); const on = (kinds, f, how = {}) => { for (const kind of kinds.split(" ")) addEventListener(kind, f, { ...how, signal: off.signal }); };
    let wait, was = innerWidth;
    on("keydown", key, { capture: true }); on("popstate", () => { if (location.href === mine.at) end("back"); }); on("hashchange", () => end("link")); on("scroll", () => { scrolled = performance.now(); }, { passive: true });
    on("touchstart touchend touchcancel", e => { fingers = e.touches.length; }, { capture: true, passive: true }); on("pointerdown pointermove pointerup", e => { if (e.pointerType === "mouse") mouse = e.buttons > 0; }, { capture: true, passive: true });
    on("resize", () => { clearTimeout(wait); wait = setTimeout(() => { if (!step || next) return; if (step.slim && !slim.matches) go(WALK[WALK.indexOf(step) + 1]); else if (innerWidth !== was) { next = step; arrive(); } else seat(goal()); was = innerWidth; }, 200); });          // app.js builds the page again 120 ms after a turn of the phone
    from = [0, 0, innerWidth, innerHeight + scrollY]; go(steps()[0]); requestAnimationFrame(look);          // the light closes in from the whole window
  }
  function move(by) {
    const all = steps(), i = all.indexOf(next ?? step) + by;
    if (i >= 0 && i < all.length) go(all[i]); else if (i > 0 && performance.now() - went > 250) end();          // quick taps on "Next" do not take the last card away unread
  }
  function go(to, place) {
    if (!$("#bar-more").hidden) $("#bar-open").click();
    went = performance.now(); next = to; example = false;
    if (to.name === "keep") give();                                          // the last step already shows the reader's own view: that is what a link or a picture keeps
    else if (to.name === "answer" && step.name === "rule" && log.past.length) set({});
    else {
      const start = first(); example = to.name === "answer";
      Object.assign(log, { past: [], next: [], at: JSON.stringify(STEPS().map(k => start[k])) }); map.chosen = to.name === "place";
      set({ ...start, ...said(to.start), ...(place === undefined ? {} : { place }) }, false, true);
    }
    requestAnimationFrame(arrive);                                           // after the page has drawn itself, in the same picture
  }
  function arrive() {
    if (!mine || !next) return;
    const all = steps(), i = all.indexOf(next); if (step) from = light.now;
    step = next; next = null; stood = ""; since = performance.now(); fingers = 0; clearTimeout(rest.later);
    if (!news()) usual = map.last.now;
    document.body.dataset.tour = card.dataset.at = step.name;
    $("#tour-title").textContent = step.title; $("#tour-text").scrollTop = 0;
    $("#tour-count").textContent = `${i + 1} of ${all.length}`; $("#tour-back").style.visibility = i ? "" : "hidden"; $("#tour-next").textContent = i < all.length - 1 ? "Next" : "Finish";
    $("#tour-holes").replaceChildren(...all.map((_, k) => Object.assign(document.createElement("i"), { className: k < i ? "done" : k === i ? "now" : "" })));
    land_(); answer(); lit = parts(); shade();
    const to = goal(true); seat(to); if (Math.abs(to - scrollY) > 1) roll(to);
    lay(); if (!i || document.activeElement !== $("#tour-back")) $("#tour-next").focus({ preventScroll: true });
  }
  const land_ = () => { for (const row of $$(".row")) for (const move of row.getAnimations()) move.cancel(); };          // from one step to the next, the rows of the list do not fly
  function give() { map.chosen = mine.chosen; set({ ...mine.state }, false, true); Object.assign(log, { past: [...mine.log.past], next: [...mine.log.next], at: mine.log.at }); wall.kept = mine.kept; }
  function end(how) {                                                        // back: with the back button of the browser. link: somebody opened a link to another view. That one is shown, and the arrow leads back to the reader's own
    if (!mine || mine.over) return;
    if (!$("#bar-more").hidden) $("#bar-open").click();
    if (how === "link") { Object.assign(state, { all: mine.state.all, unfold: mine.state.unfold }); Object.assign(log, mine.log); } else give();
    mine.over = true; step = next = null; off.abort(); if (!how) history.back();          // the entry of begin() is no longer needed
    requestAnimationFrame(() => {
      for (const e of dark) e.removeAttribute("inert");
      light.remove(); card.remove(); delete document.body.dataset.tour; bar.style.bottom = "";
      scrollTo({ top: mine.y, behavior: "instant" }); button.focus({ preventScroll: true });
      mine = null; lit = []; dark = new Set(); quiet = performance.now() + 400;
      const wait = Object.assign(document.createElement("div"), { id: "tour-wait" }); document.body.append(wait); setTimeout(() => wait.remove(), 400);          // the second tap of a double tap on "Finish" would press what lies under the card
    });
  }
  function key(e) {
    const here = document.activeElement, still = !here || here === document.body, go_ = { ArrowRight: 1, ArrowLeft: -1, Enter: still ? 1 : 0 }[e.key];
    if (e.key !== "Escape" && (e.ctrlKey || e.metaKey || e.altKey || !still && !card.contains(here) || go_ === undefined || go_ === 0 && !e.repeat)) return;          // in the light the keys belong to the page
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key === "Escape") end(); else if (!e.repeat && !(e.key === "ArrowRight" && steps().at(-1) === (next ?? step))) move(go_);
  }

  /* ---- light, shadow, card */
  function box(all, whole = false) {                                         // around all parts, in the window. whole: as if nothing were pinned to its edge
    const r = all.map(e => {
      const { left, right, top, height } = e.getBoundingClientRect(), pin = whole && e.closest("#ticket, #years"), by = pin ? pin.parentElement.getBoundingClientRect().top - pin.getBoundingClientRect().top : 0, up = e.matches(".row") ? e.offsetTop - scrollY : top + by;          // a row that glides to its new place counts from there
      return [left, up, right, up + height];
    });
    return [0, 1, 2, 3].map(i => Math[i < 2 ? "min" : "max"](...r.map(q => q[i])));
  }
  const margin = () => slim.matches ? 6 : step.ticket ? 3 : 10, edge = () => slim.matches ? card.getBoundingClientRect().top : innerHeight, room = () => edge() - 2 * (GAP + margin());
  function parts() {                                                         // what is lit stays lit until the next step or another size of the window: a sentence that gets one line longer must not put out the light under the finger. Only the rows of the list come and go
    const most = Math.min(step.most ?? Infinity, room()), there = [], key = [step.name, innerWidth, innerHeight].join(), stays = key === stood && !step.most; let high = 0; stood = key;
    for (const one of said(step.light)) {
      const more = (typeof one === "string" ? $$(one) : [one]).filter(e => e.getBoundingClientRect().height > 0), [, top, , low] = box([...there, ...more], true);
      if (there.length && more.length && low - top > Math.max(most, high) && !(stays && more.some(e => lit.includes(e)))) break;          // what stands beside the lit part is always welcome
      there.push(...more); high = low - top;
    }
    while (there.length > 1 && there.at(-1).matches(".group > h3")) there.pop();          // no heading without a row
    return there;
  }
  const half = () => lit.some(e => e.matches("#ticket .rule, .ticket .answer"));          // half a ticket has a line of its own, 3 px wide
  function area(whole) {                                                     // what the light covers. On a small phone the first one or two lines of the sentence stay in the shadow, always whole lines
    const r = box(lit, whole), side = half() ? 3 : margin(), wide = r[0] < 20 && !step.ticket ? 18 : side;          // wide: what reaches from edge to edge, as most parts on a phone, is lit from edge to edge, with the arrows at the ends of its lines
    const snug = (i, far) => { const e = far(lit, e => e.getBoundingClientRect()[i]); return e.id === "years" ? -6 : e.matches(SNUG) ? 0 : side; };          // right above the years stands the line under the chosen word: 3 px stay free between it and the frame
    const over = step.name === "rule" ? r[3] - r[1] - room() : 0, line = over > 0 ? parseFloat(getComputedStyle($("#rule")).lineHeight) : 1, cut = Math.ceil(over / line);
    return [r[0] - wide, r[1] - snug("top", d3.least) + (over > 0 && cut < 3 ? cut * line : 0), r[2] + wide, r[3] + snug("bottom", d3.greatest)];
  }
  function shade() {
    const now = new Set($$(REST)), walk = e => { for (const c of e.children) if (c !== card && c !== light && !lit.includes(c)) lit.some(l => c.contains(l)) ? walk(c) : now.add(c); };
    walk(document.body); light.className = half() ? "own" : "";
    for (const e of dark) if (!now.has(e)) e.removeAttribute("inert");
    for (const e of now) e.setAttribute("inert", "");
    dark = now;
  }
  function goal(fresh = false) {                                             // where the page has to stand, so that the lit part is free. The reader may scroll as long as it stays free
    if (step.at) { const top = scrollY + $(step.at).getBoundingClientRect().top - GAP - margin(); return fresh ? top : Math.max(top, scrollY); }
    if (!lit.length) return scrollY;
    const [, top, , low] = area(true), a = scrollY + low + GAP - edge(), b = scrollY + top - GAP, fits = a <= b, free = scrollY >= a && scrollY <= b;
    const to = !fresh || free || fits && step.ticket && !slim.matches ? Math.max(Math.min(a, b), Math.min(Math.max(a, b), scrollY)) : fits ? (a + b) / 2 : step.low ? a : b;
    return Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, to));
  }
  function roll(to) { scrolled = performance.now(); scrollTo({ top: to, behavior: calm.matches ? "instant" : "smooth" }); }
  function seat(to) {                                                        // the card: beside the ticket, or over it while the right side is lit. In one column style.css and tour.css know its place
    if (slim.matches) { card.style.left = card.style.top = ""; bar.style.bottom = step.name === "bar" ? `${innerHeight - edge() + GAP + 3}px` : ""; return; }
    const ticket = $("#ticket"), side = ticket.parentElement.getBoundingClientRect(), high = card.offsetHeight, [, top, , low] = area(true), pinned = Math.max(0, parseFloat(getComputedStyle(ticket).top) - (side.top + scrollY - to));
    const at = step.ticket ? (top + low) / 2 + scrollY - to + pinned - high / 2 : innerHeight / 2 + 130 - high;
    card.style.left = `${step.ticket ? side.right + 28 : side.left - (card.offsetWidth - side.width) / 2}px`; card.style.top = `${Math.max(GAP, Math.min(innerHeight - high - GAP, at))}px`;
  }
  function lay() {
    if (!lit.length) return;                                                 // the small bar comes a moment after the ticket is out of sight
    const r = area(), y = scrollY, k = calm.matches ? 1 : d3.easeCubicInOut(Math.min(1, (performance.now() - since) / 350)), pinned = step.name === "bar" || Math.abs(box(lit, true)[1] - box(lit)[1]) > 1;          // what is pinned to the window has a light that is pinned too: no trembling
    const wide = document.documentElement.clientWidth, to = [r[0] < 3 ? 0 : r[0], r[1] + y, r[2] > wide - 3 ? wide : r[2], r[3] + y], [l, t, right, b] = light.now = to.map((v, i) => from[i] + (v - from[i]) * k);
    const css = `position:${pinned ? "fixed" : "absolute"};left:${l.toFixed(1)}px;top:${(pinned ? t - y : t).toFixed(1)}px;width:${(right - l).toFixed(1)}px;height:${(b - t).toFixed(1)}px`;
    if (light.said !== css) light.style.cssText = light.said = css;
  }
  function answer() {
    const says = whole(said(step.says)); if ($("#tour-says").textContent !== says) $("#tour-says").textContent = says;          // over the chart of other rules the reader chooses which number it tries
    const line = $("#tour-try"), [lead, text] = step.done?.(map.last) || (step.ask ? ["Try it", step.ask()] : ["", ""]);
    if (line.dataset.says === lead + text) return;
    line.dataset.says = lead + text; line.replaceChildren(...(lead ? [Object.assign(document.createElement("b"), { textContent: whole(`${lead}:`) }), ` ${whole(text)}`] : []));
  }
  function look() {
    if (!mine) return;
    requestAnimationFrame(look);
    if (!step || next) return;
    clearTimeout(rest.later);                                                // the address stays the reader's own: a reload in the middle shows their view
    if (state.open && (step.name === "list" || step.name === "order")) return go(WALK.find(s => s.name === "place"), state.place);          // a place opened early has its own step
    answer();
    const now = parts(); if (now.length !== lit.length || now.some((e, i) => e !== lit[i] || e.parentElement.closest("[inert]"))) { lit = now; shade(); }          // the last one: an open place that moves to another group of the list
    lay();
    if (!fingers && !mouse && performance.now() - scrolled > 160) { const to = goal(); if (Math.abs(to - scrollY) > 1.5) roll(to); }
  }

  button.hidden = !("inert" in button); button.onclick = begin;              // a browser from before 2023 may not know "inert": there the shadow would not keep clicks away
}
