/* Where is winter still safe? One rule on a ticket, and everything it changes.

   state    what the reader has chosen. Only set() changes it
   judge()  what follows from it, calculated from the daily measurements
   draw…()  one part of the page each. All of them read the same state and the same answer, so they always agree.
   rest()   after every change that is finished: one step for undo, and the link to exactly this view
   theme.js  light, dark or default */
"use strict";

const $ = (what, where = document) => where.querySelector(what), $$ = (what, where = document) => [...where.querySelectorAll(what)];
const colour = name => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
const wide = what => $(what).getBoundingClientRect().width;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const LEAP = 120, TOP_CM = 120, SHORTEST = 7, FEW = 6;                      // slot of 29 February, deepest rule, shortest period in days, quiet rows on a phone before "show the others"
const LEAST = 10, STEP = 100;                                               // the shortest period in winters: the rule speaks of ten. Steps of the altitude in metres
let T, P, W, S, MISSING, SNOW, PLACES, EXPERTS, WHOLE, state, frame = 0, size = {};          // EXPERTS: their rule. WHOLE: the periods and altitudes at the start

/* ---- dates: slot 0 is 1 November, slot 181 is 30 April, slot 120 is 29 February */
const long = d3.utcFormat("%-d %B"), short = d3.utcFormat("%-d %b");
const date = (slot, winter = 2000) => new Date(Date.UTC(winter - 1, 10, 1) + 864e5 * (slot > LEAP && !leap(winter) ? slot - 1 : slot));
const leap = winter => new Date(Date.UTC(winter, 1, 29)).getUTCMonth() === 1;
const slotOf = text => { const [m, d] = text.split("-").map(Number); return Math.round((Date.UTC(m > 10 ? 1999 : 2000, m - 1, d) - Date.UTC(1999, 10, 1)) / 864e5); };
const season = w => `${w - 1}/${String(w).slice(2)}`;
const span = (from, to) => to - from + 1 - (from <= LEAP && to >= LEAP);    // days of the period in a winter without 29 February
const enoughDays = n => Math.ceil(n * T.measured[0] / T.measured[1]);       // 128 of 136 under the experts' rule, the same share for other periods

/* ---- the numbers of the rule */
const PARAMS = {
  cm: { name: "Snow depth", low: () => 1, high: () => TOP_CM, say: v => `${v} cm`, ticks: [1, 30, 60, 90, 120], tick: v => `${v} cm` },
  days: { name: "Days per winter", low: () => 1, high: () => span(state.from, state.to), say: v => `${v} ${v === 1 ? "day" : "days"}`, ticks: [1, 30, 60, 90, 120, 150, 181], tick: v => v },
  from: { name: "First day", low: () => 0, high: () => S - 1, say: v => long(date(v)), brief: v => short(date(v)), ticks: [0, 30, 61, 92, 121, 152], tick: v => short(date(v)) },
  to: { name: "Last day", low: () => 0, high: () => S - 1, say: v => long(date(v)), brief: v => short(date(v)), ticks: [0, 30, 61, 92, 121, 152], tick: v => short(date(v)) },
  of10: { name: "Winters out of ten", low: () => 1, high: () => 10, say: v => `${v} of 10`, ticks: d3.range(1, 11), tick: v => v },
};
const days = (s = state) => Math.min(s.days, span(s.from, s.to));           // the reader's number, unless the period is shorter
const value = key => key === "days" ? days() : state[key];
const metres = v => d3.format(",")(v), out = p => PLACES[p].altitude < state.low || PLACES[p].altitude >= state.high;
const years = when => { const a = state[`${when}0`], b = state[`${when}1`]; return `${a}–${Math.floor(a / 100) === Math.floor(b / 100) ? String(b).slice(2) : b}`; };
const recent = () => state.now1 === T.winters[1], today = () => recent() ? "today" : `in ${years("now")}`;          // "still" and "no longer" are only true if the second period ends now

/* What the reader touches or looks at stays where it is, although rows come and go higher up: the open place if it is in sight, otherwise the part of the page in the middle of the window */
const HOLD = ".row, .place, #more, #heights, main > section", hold = e => e?.closest("#years, .wall-head") ? $("#groups") : e?.closest(HOLD) ?? null;          // the words and lines above the list keep their distance to it
let held = null;
function anchor() {
  if (scrollY <= 0) return null;
  const seen = e => { const r = e.getBoundingClientRect(); return r.bottom > 80 && r.top < innerHeight - 40; };
  if (held?.isConnected && seen(held)) return held;
  if (panel.isConnected && !panel.hidden && seen(panel)) return panel;
  return $$("main > section").find(e => { const r = e.getBoundingClientRect(); return r.top < innerHeight / 2 && r.bottom > innerHeight / 2; }) || null;
}
function set(patch, busy = false, exact = false) {
  if (patch.from === LEAP) patch.from = state.from < LEAP ? LEAP + 1 : LEAP - 1;
  if (patch.to === LEAP) patch.to = state.to < LEAP ? LEAP + 1 : LEAP - 1;
  if ("place" in patch ? patch.place !== null : Object.keys(patch).length) wall.kept = null;
  const s = Object.assign(state, patch), fit = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
  s.cm = fit(s.cm, 1, TOP_CM); s.of10 = fit(s.of10, 1, 10); s.days = fit(s.days, 1, S - 1);
  if ("to" in patch && !("from" in patch)) s.to = fit(s.to, s.from + SHORTEST, S - 1);
  s.from = fit(s.from, 0, S - 1 - SHORTEST); s.to = fit(s.to, 0, S - 1);
  if (s.to < s.from + SHORTEST) s.from = Math.max(0, s.to - SHORTEST);
  if (s.from === LEAP) s.from--; if (s.to === LEAP) s.to++;                 // 29 February is no day of the rule: three winters of four do not have it
  if ("days" in patch && !exact) s.days = days();
  s.winter = fit(s.winter, T.winters[0], T.winters[1]);
  if ("active" in patch && !("tab" in patch) && s.tab !== "both") s.tab = s.active;          // the chart of other rules follows the chosen number
  s.busy = busy;
  if (STEPS().some(k => k in patch)) undone("");                             // the next change, and what the arrow brought back is no longer true
  if (!busy && s.place !== null && out(s.place)) { s.place = null; s.open = false; }
  frame ||= requestAnimationFrame(() => {
    frame = 0;
    const still = anchor(), top = still?.getBoundingClientRect().top, focus = document.activeElement, legend = focus?.closest("#map-title") && focus.className, homes = wall.home, order = wall.order;
    const tops = !s.busy && !calm.matches ? new Map(wall.cells.filter(c => c.row.isConnected).map(c => [c.row, c.row.getBoundingClientRect().top])) : null;
    draw();
    if (still?.isConnected) { const by = still.getBoundingClientRect().top - top; if (Math.abs(by) >= 1) scrollBy({ top: by, behavior: "instant" }); }
    if (focus !== document.activeElement && focus && focus !== document.body) (focus.isConnected && focus.offsetParent ? focus : legend && $(`#map-title .${legend}`) || (panel.hidden ? $(".row") ?? $("#undo") : inside("#tries-title"))).focus({ preventScroll: true });          // a row that moves to another group, or a button that is no longer needed, would lose the keyboard
    if (tops && (homes.join() !== wall.home.join() || order.join() !== wall.order.join())) glide(tops);
    if (!s.busy) rest();
  });
}
function glide(tops) {                                                      // rows that change their group or their order slide there
  for (const { row } of wall.cells) if (row.isConnected && tops.has(row)) {
    const now = row.getBoundingClientRect().top, by = tops.get(row) - now;
    if (Math.abs(by) > 1 && now < innerHeight + 200 && now > -200) row.animate({ transform: [`translateY(${by}px)`, "none"] }, { duration: 420, easing: "ease-in-out" });
  }
}

/* ---- from the daily snow to the answer */
const PERIOD = {};                                                          // the winters of each period, counted from 0
function periods() { for (const when of ["then", "now"]) PERIOD[when] = d3.range(state[`${when}0`] - T.winters[0], state[`${when}1`] - T.winters[0] + 1); }
const needed = when => Math.ceil(PERIOD[when].length * T.enough[+(when === "now")] / (T[when][1] - T[when][0] + 1) - 1e-9);          // 20 of 30 winters and 8 of 10, the same share for other periods
const nth = (values, n) => n < 1 || n > values.length ? 0 : values.sort((a, b) => b - a)[n - 1];
const asked = count => Math.ceil(state.of10 * count / 10);                  // how many of the counted winters must be good
const enough = (then, now) => then >= needed("then") && now >= needed("now");
const kind = (then, now) => then ? now ? "safe" : "lost" : now ? "new" : "never";

function judge() {
  periods();
  const { cm, from, to, of10 } = state, need = enoughDays(span(from, to)), ask = days();
  const deep = new Uint8Array(P * W), counts = new Uint8Array(P * W);
  for (let i = 0; i < P * W; i++) {
    let d = 0, m = 0;
    for (let k = i * S + from, end = i * S + to; k <= end; k++) { const v = SNOW[k]; if (v !== MISSING) { m++; if (v >= cm) d++; } }
    deep[i] = d; counts[i] = m >= need;
  }
  const places = PLACES.map((_, p) => {
    const tally = when => { let good = 0, all = 0, sum = 0; for (const w of PERIOD[when]) if (counts[p * W + w]) { all++; sum += deep[p * W + w]; if (deep[p * W + w] >= ask) good++; } return { good, all, few: all < needed(when), share: all ? good / all : 0, mean: all ? sum / all : 0, pass: all > 0 && good * 10 >= of10 * all }; };
    const then = tally("then"), now = tally("now");
    return { then, now, out: out(p), state: enough(then.all, now.all) ? kind(then.pass, now.pass) : "short" };
  });
  const inside = places.filter(d => !d.out), sum = d3.rollup(inside, v => v.length, d => d.state), n = k => sum.get(k) || 0;
  return { deep, counts, places, n, then: n("safe") + n("lost"), now: n("safe") + n("new"), within: inside.length, all: inside.length - n("short"), takes: p => !places[p].out && places[p].state !== "short" };
}

/* The hardest rule a place still passes, when only one number changes: most days at this depth, deepest snow on this many days */
function limits(p, when, R) {
  const good = [], level = [], ask = days(), pile = new Uint8Array(TOP_CM + 1);
  for (const w of PERIOD[when]) if (R.counts[p * W + w]) {
    good.push(R.deep[p * W + w]);
    pile.fill(0);
    for (let k = (p * W + w) * S + state.from, end = (p * W + w) * S + state.to; k <= end; k++) if (SNOW[k] !== MISSING) pile[Math.min(SNOW[k], TOP_CM)]++;
    let cm = TOP_CM, sum = pile[cm];
    while (cm > 0 && sum < ask) sum += pile[--cm];
    level.push(cm);
  }
  const k = asked(good.length);
  return { days: nth(good, k), cm: nth(level, k) };
}

/* How many places pass if this number of the rule changes and the others stay */
function outlook(key, R) {
  const low = PARAMS[key].low(), high = PARAMS[key].high(), line = { then: new Array(high - low + 1).fill(null), now: [] };
  line.now = [...line.then];
  const valid = d3.range(P).filter(R.takes);
  if (key === "from" || key === "to") {
    const good = { then: new Uint8Array(P * S), now: new Uint8Array(P * S) }, all = { then: new Uint8Array(P * S), now: new Uint8Array(P * S) };
    const step = key === "from" ? -1 : 1, start = key === "from" ? state.to : state.from, need = d3.range(S).map(q => enoughDays(span(Math.min(q, start), Math.max(q, start))));
    const ask = d3.range(S).map(q => Math.min(state.days, span(Math.min(q, start), Math.max(q, start))));
    for (const when of ["then", "now"]) for (let p = 0; p < P; p++) for (const w of PERIOD[when]) {
      let d = 0, m = 0;
      for (let q = start; q >= 0 && q < S; q += step) {
        const v = SNOW[(p * W + w) * S + q];
        if (v !== MISSING) { m++; if (v >= state.cm) d++; }
        if (m >= need[q]) { all[when][p * S + q]++; if (d >= ask[q]) good[when][p * S + q]++; }
      }
    }
    for (let q = start + step * SHORTEST; q >= 0 && q < S; q += step) {
      if (q === LEAP) continue;
      line.then[q] = line.now[q] = 0;
      for (let p = 0; p < P; p++) if (!R.places[p].out && enough(all.then[p * S + q], all.now[p * S + q])) for (const when of ["then", "now"]) if (good[when][p * S + q] * 10 >= state.of10 * all[when][p * S + q]) line[when][q]++;
    }
    for (const when of ["then", "now"]) if (line[when][LEAP - 1] !== null) line[when][LEAP] = line[when][LEAP - 1];
    return line;
  }
  for (const when of ["then", "now"]) {
    const most = valid.map(p => key === "of10" ? Math.floor(10 * R.places[p][when].good / R.places[p][when].all + 1e-9) : limits(p, when, R)[key]);
    line[when] = line[when].map((_, i) => most.filter(m => m >= low + i).length);
  }
  return line;
}

/* The field of rules: for every depth the largest number of days with which a place still passes. Kept until period, winters or place change */
let kept = {};
const ages = () => [state.then0, state.then1, state.now0, state.now1].join();
function field(p, R) {
  const slot = p === null ? "all" : "one", key = [p, state.from, state.to, state.of10, ages(), ...(p === null ? [state.low, state.high] : [])].join();
  if (kept[slot]?.key === key) return kept[slot];
  const n = span(state.from, state.to), one = p !== null, list = one ? [p] : d3.range(P), cells = new Uint8Array(n * TOP_CM), tally = { then: new Int16Array(n + 2), now: new Int16Array(n + 2) };
  const most = {};
  for (const when of ["then", "now"]) most[when] = list.map(q => {
    const winters = PERIOD[when].filter(w => R.counts[q * W + w]), pile = winters.map(w => {
      const left = new Uint8Array(TOP_CM + 1);
      for (let k = (q * W + w) * S + state.from, end = (q * W + w) * S + state.to; k <= end; k++) if (SNOW[k] !== MISSING) left[Math.min(SNOW[k], TOP_CM)]++;
      for (let c = TOP_CM - 1; c >= 0; c--) left[c] += left[c + 1];
      return left;
    }), k = asked(winters.length), row = new Uint8Array(TOP_CM + 1), column = new Uint8Array(winters.length);
    for (let c = 1; c <= TOP_CM; c++) { for (let i = 0; i < pile.length; i++) column[i] = pile[i][c]; column.sort(); row[c] = k >= 1 && k <= column.length ? Math.min(n, column[column.length - k]) : 0; }
    return row;
  });
  const names = ["never", "safe", "lost", "new"], share = { fewer: 0, more: 0, most: 0 };
  for (let c = 1; c <= TOP_CM; c++) {
    for (const when of ["then", "now"]) { tally[when].fill(0); list.forEach((q, i) => { if (one ? R.places[q].state !== "short" : R.takes(q)) tally[when][most[when][i][c]]++; }); for (let d = n - 1; d >= 0; d--) tally[when][d] += tally[when][d + 1]; }
    for (let d = 1; d <= n; d++) {
      const then = tally.then[d], now = tally.now[d], at = (TOP_CM - c) * n + d - 1, gone = then - now;
      if (gone > 0) share.fewer++; else if (gone < 0) { share.more++; share.most = Math.max(share.most, now); }
      cells[at] = one ? names.indexOf(kind(then, now)) : gone < 0 ? 6 : !then ? 0 : !gone ? 1 : gone <= 5 ? 2 : gone <= 10 ? 3 : gone <= 15 ? 4 : 5;
    }
  }
  return kept[slot] = { key, n, one, cells, share, short: one && R.places[p].state === "short" };
}

/* ---- the ticket: the sentence, its slider and the answer */
const list = names => names.join(", ").replace(/, ([^,]*)$/, " and $1");
const some = (n, one = "place", more = "places") => `${n} ${n === 1 ? one : more}`;
const close = t => !t.pass && t.good > 0 && (t.good + 1) * 10 >= state.of10 * t.all;          // one good winter more, and the place would pass
const same = () => Object.keys(EXPERTS).every(k => value(k) === EXPERTS[k]), whole = () => Object.keys(WHOLE).every(k => state[k] === WHOLE[k]);

const WHOSE = () => same() ? "The experts’ rule:" : "Your rule:";          // one changed number, and it is no longer theirs

function drawRule(R) {
  for (const b of $$("[data-k]")) {
    const key = b.dataset.k, a = PARAMS[key];
    b.textContent = (a.brief || a.say)(value(key));
    b.setAttribute("aria-pressed", key === state.active);
    b.setAttribute("aria-label", `${a.name}: ${a.say(value(key))}. Change`);
  }
  if ($("#whose").textContent !== WHOSE()) $("#whose").textContent = WHOSE();
  const key = state.active, a = PARAMS[key], at = value(key), low = a.low(), high = a.high(), expert = EXPERTS[key], moved = at !== expert && expert <= high;
  for (const t of $$("[data-tuner]")) {
    const r = $("input", t);
    r.min = low; r.max = high; r.value = at;
    r.setAttribute("aria-label", a.name); r.setAttribute("aria-valuetext", a.say(at));
  }
  for (const t of $$("[data-tuner]")) {
    const track = t.closest("#bar") ? size.barTrack : size.track, place = 14 + (track - 28) * (expert - low) / (high - low), text = `experts: ${(a.brief || a.say)(expert)}`, long = width(text, "s1", 400);
    $("[data-name]", t).textContent = a.name;
    $(".expert", t).hidden = expert > high; $(".expert", t).style.left = `${place}px`;
    $(".mark", t).textContent = moved ? text : ""; $(".mark", t).style.left = `${Math.max(0, Math.min(track - long, place - long / 2))}px`;
    $(".low", t).textContent = moved ? "" : a.say(low); $(".high", t).textContent = moved ? "" : a.say(high);
  }
  const left = R.within - R.all, gone = R.places.filter(d => !d.out && d.state === "short" && !d.now.few && d.now.pass).length, L = { then: PERIOD.then.length, now: PERIOD.now.length }, heads = [!R.within && `No place lies between ${metres(state.low)} and ${metres(state.high)} m.`, state.days !== days() && `Only ${some(days(), "day fits", "days fit")} between these dates, so the rule asks for ${days()} instead of ${state.days}.`, left && `${some(left)} ${left === 1 ? "is" : "are"} not counted: too few measurements in one of the two periods.${gone ? left === 1 ? ` It passes ${today()}.` : ` ${gone} of them ${gone === 1 ? "passes" : "pass"} ${today()}.` : ""}`,
    state.of10 === 10 && L.then > L.now && `Unfair to the past: 10 of 10 asks for up to ${L.then} good winters then, but for only ${L.now} now.`].filter(Boolean);
  if ($("#fits").textContent !== heads.join(" ")) { $("#fits").hidden = !heads.length; $("#fits").textContent = heads.join(" "); if (!state.busy) stick(); }
}

function drawAnswer(R) {
  for (const e of $$("[data-was]")) { e.textContent = R.then; e.classList.toggle("fell", R.now < R.then); }          // crossed out only if it went down. The years stand above both numbers, whatever happens
  for (const e of $$("[data-is]")) e.textContent = R.now;
  const above = state.low > WHOLE.low, below = state.high < WHOLE.high;
  $("[data-of]").textContent = above || below ? `Snow-safe, of ${R.all} ${above && below ? `at ${metres(state.low)}–${metres(state.high)} m` : above ? `from ${metres(state.low)} m` : `below ${metres(state.high)} m`}` : `Snow-safe places, of ${R.all}`;
  for (const e of $$("[data-years]")) e.textContent = years(e.dataset.years);
  const word = R.now === R.then ? "The same" : `${Math.abs(R.now - R.then)} ${R.now < R.then ? "fewer" : "more"}`;
  if ($("#change").textContent !== word) $("#change").textContent = word;          // a screen reader says it aloud: only when it is new
  const start = same() && whole();
  $("#experts").hidden = !start; for (const b of $$("[data-reset]")) { b.hidden = start; b.textContent = whole() ? "Back to the experts’ rule" : "Back to the start"; }
  const pass = d3.range(P).filter(p => R.places[p].now.pass && R.takes(p)), high = pass.filter(p => PLACES[p].mountain), rest = pass.filter(p => !PLACES[p].mountain), just = rest.filter(p => (R.places[p].now.good - 1) * 10 < state.of10 * R.places[p].now.all), names = q => list(q.map(p => PLACES[p].name));
  const peaks = !high.length ? "" : high.length === pass.length ? high.length === 1 ? `It is a weather station on a mountain, ${names(high)}.` : `${high.length === 2 ? "Both" : `All ${high.length}`} are weather stations on mountains.` : `${high.length} of the ${pass.length} ${high.length === 1 ? "is a weather station on a mountain" : "are weather stations on mountains"}.`;
  const others = !rest.length ? "" : rest.length <= 2 ? `${names(rest)} ${just.length === rest.length ? `only just ${rest.length === 1 ? "passes" : "pass"}` : just.length ? `also pass, ${names(just)} only just` : rest.length === 1 ? "also passes" : "also pass"}.` : just.length ? `${high.length ? "Of the others, " : ""}${just.length > 2 ? just.length : names(just)} only just ${just.length === 1 ? "passes" : "pass"}.` : "";
  const lost = d3.range(P).filter(p => R.places[p].state === "lost" && !R.places[p].out), near = lost.filter(p => close(R.places[p].now)).length;
  const missed = !near ? "" : lost.length === 1 ? "The lost place misses by one winter." : near === lost.length ? `${near === 2 ? "Both" : `All ${near}`} lost places miss by one winter.` : `${near} of the ${lost.length} lost places ${near === 1 ? "misses" : "miss"} by one winter.`;
  $("#who").textContent = [...(pass.length ? [peaks, high.length ? others : others.replace(/also /, "")] : [`No place ${above || below ? "at these altitudes " : ""}passes this rule ${today()}.`]), missed, ...pass.filter(p => doubt(R, p)).map(p => `${PLACES[p].name} passes, but its snow record is doubtful.`)].filter(Boolean).join(" ").replace(/(\d) (?=\S)/g, "$1\u00a0");          // a number stays with its word
}

/* ---- the map */
const map = {};
function buildMap() {
  const k = size.map / 1000, svg = d3.select("#map").attr("viewBox", `0 0 ${size.map} ${(T.map.height * k).toFixed(1)}`).html(""), land = svg.append("g").attr("transform", `scale(${k})`);
  land.selectAll("path").data(T.map.cantons).join("path").attr("class", "canton").attr("d", d => d);
  land.append("path").attr("class", "lake").attr("d", T.map.lakes);
  map.big = size.slim ? 6 : 8; map.tiny = size.slim ? 3.5 : 5;
  map.at = apart(PLACES.map(d => d.at.map(v => v * k)), 2 * map.big + 2);
  map.lines = svg.append("g"); map.dots = svg.append("g"); map.names = svg.append("g");
  buildHeights();
  const near = d3.Delaunay.from(map.at), find = e => { const p = found(e); return p === null || out(p) ? null : p; }, found = e => {                            // a dot, a name, or the next dot around
    const [x, y] = d3.pointer(e, svg.node()), p = near.find(x, y), far = Math.hypot(x - map.at[p][0], y - map.at[p][1]);
    return far < map.big + 2 ? p : map.boxes?.find(b => x > b.x0 - 2 && x < b.x1 + 2 && y > b.y0 - 3 && y < b.y1 + 3)?.p ?? (far < (size.slim ? 24 : 40) ? p : null);
  };
  svg.on("click", e => { const p = find(e); if (p !== null) pick(p); })
    .on("pointermove", e => { if (e.pointerType === "mouse") point(find(e)); }).on("pointerleave", () => point(null));
}
function apart(at, least) {                                                  // dots that would cover each other step aside, both by the same way
  const out = at.map(d => [...d]);
  for (let i = 0; i < 60; i++) {
    let calm = true;
    for (let a = 0; a < out.length; a++) for (let b = a + 1; b < out.length; b++) {
      const x = out[b][0] - out[a][0], y = out[b][1] - out[a][1], far = Math.hypot(x, y) || .01, push = (least - far) / 2;
      if (push > .05) { calm = false; out[a][0] -= x / far * push; out[a][1] -= y / far * push; out[b][0] += x / far * push; out[b][1] += y / far * push; }
    }
    if (calm) break;
  }
  return out;
}

function point(p) {                                                           // the place under the mouse: named on the map, underlined in the wall
  if (p === map.over) return;
  map.over = p;
  wall.cells.forEach((c, i) => c.row.classList.toggle("near", i === p));
  drawMap(map.last);
}

const FAMOUS = new Set(["Zermatt", "Zürich", "Genève"]), town = p => PLACES[p].name.split(" / ")[0];          // named in grey, so that a reader finds the way
const SAY = k => (recent() ? { safe: "still snow-safe", lost: "no longer snow-safe", new: "snow-safe only now", never: "snow-safe neither then nor now" }
  : { safe: "snow-safe in both periods", lost: `snow-safe only in ${years("then")}`, new: `snow-safe only in ${years("now")}`, never: "snow-safe in neither period" })[k] ?? "not measured well enough";
function drawMap(R) {
  map.last = R;
  const open = state.place, words = recent() ? ["still snow-safe", "no longer", "only now", "neither then nor now"] : ["in both periods", `only in ${years("then")}`, `only in ${years("now")}`, "in neither"], counts = ["safe", "lost", "new", "never", "short"].map((k, i) => [k, words[i] ?? "too few measurements"]).filter(([k]) => R.n(k)), said = counts.map(([k, t]) => k + R.n(k) + t).join();
  if (map.said !== said) { map.said = said; $("#map-title").replaceChildren(...counts.map(([k, t]) => Object.assign(document.createElement("button"), { className: k, textContent: `${R.n(k)} ${t}`, title: "Show them in the list", onclick: () => { set({ sort: "status" }); later(() => goTo(wall.groups[k].box)); } }))); }
  const rank = p => R.places[p].out ? 0 : ({ never: 0, short: 0, safe: 1, new: 2, lost: 3 })[R.places[p].state], must = [...new Set([open, map.over])].filter(p => p !== null && p !== undefined && !out(p)), r = p => rank(p) ? map.big : must.includes(p) ? map.big - 1 : map.tiny;
  const order = d3.range(P).sort((a, b) => rank(a) - rank(b) || a - b), quiet = p => !rank(p) && !must.includes(p);          // the lost ones last: they lie on top and get their names first
  map.dots.selectAll("circle.ring").data(open === null || out(open) ? [] : [open]).join("circle").attr("class", "ring").attr("cx", p => map.at[p][0]).attr("cy", p => map.at[p][1]).attr("r", map.big + 4);
  map.dots.selectAll("circle.dot").data([...order].sort((a, b) => (a === open) - (b === open)), p => p).join("circle").attr("class", p => `dot ${R.places[p].state}${R.places[p].out ? " out" : ""}`).attr("cx", p => map.at[p][0]).attr("cy", p => map.at[p][1]).attr("r", p => r(p) - (R.places[p].state === "new" ? 1 : 0)).order();
  // Every name looks for the spot around its dot where it covers least. This happens once for every rule, so no name moves when a place is chosen
  const dots = order.map(p => { const [x, y] = map.at[p], s = rank(p) ? map.big + 3 : map.tiny + 2; return { p, x, y, s, x0: x - s, x1: x + s, y0: y - s, y1: y + s, heavy: rank(p) ? 6 : size.slim ? 1.5 : 4 }; });
  const cut = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)), high = size.slim ? 14 : 17;
  const through = ([ax, ay], [bx, by], d) => { const t = Math.max(0, Math.min(1, ((d.x - ax) * (bx - ax) + (d.y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); return Math.hypot(ax + t * (bx - ax) - d.x, ay + t * (by - ay) - d.y) < d.s; };          // a line that touches another dot would point at the wrong place
  const spots = (p, small) => {
    const [x, y] = map.at[p], l = small ? width(town(p), "s1", 400) : width(PLACES[p].name, size.slim ? "s1" : "s2", 800), g = small ? map.tiny + 4 : map.big + 6, m = high * .36, f = g + (size.slim ? 9 : 14);
    return [[x + g, y + m], [x - g - l, y + m], [x - l / 2, y - g - 1], [x - l / 2, y + g + high * .7], [x + g * .6, y - g * .7], [x + g * .6, y + g + high * .5], [x - g * .6 - l, y - g * .7], [x - g * .6 - l, y + g + high * .5],
      // no room beside the dot: a little further away, with a line to the dot
      [x + f, y - f * .8, 0], [x + f, y + f * .8 + m, 0], [x - f - l, y - f * .8, 1], [x - f - l, y + f * .8 + m, 1], [x + 1.7 * f, y + m, 0], [x - 1.7 * f - l, y + m, 1], [x - l / 2, y - f - 4, 2], [x - l / 2, y + f + high * .8, 3]]
      .map(([a, b, end], i) => {
        const s = { p, small, x: a, y: b, x0: a - 2, x1: a + l + 2, y0: b - high * .8, y1: b + high * .25, line: end === undefined ? null : [[a - 3, b - m], [a + l + 3, b - m], [a + l / 2, b + 4], [a + l / 2, b - high * .75]][end] };
        const over = d3.sum(dots, d => cut(s, d) * (d.p === p ? 0 : d.heavy)) + (s.x0 < 0 || s.x1 > size.map ? 1e4 : 0) + (s.line ? 200 * dots.filter(d => d.p !== p && through(map.at[p], s.line, d)).length : 0);
        const gap = d => Math.hypot(Math.max(s.x0 - d.x, 0, d.x - s.x1), Math.max(s.y0 - d.y, 0, d.y - s.y1)) - d.s, own = gap({ x, y, s: small ? map.tiny + 2 : map.big + 3 }), wrong = small ? 0 : d3.sum(dots, d => d.p !== p && rank(d.p) ? Math.min(90, 12 * Math.max(0, own + 1 - gap(d))) : 0);          // a name nearer to another coloured dot seems to belong to that one, better no name
        return Object.assign(s, { over: over + (s.line && wrong > 40 ? 1e3 : 0), far: (i < 8 ? 4 * i : size.slim ? 50 + 2 * i : 120 + i) + wrong });
      });
  };
  const across = (s, o) => s.line && d3.range(1, 9).some(i => { const x = map.at[s.p][0] + i / 8 * (s.line[0] - map.at[s.p][0]), y = map.at[s.p][1] + i / 8 * (s.line[1] - map.at[s.p][1]); return x > o.x0 - 1 && x < o.x1 + 1 && y > o.y0 && y < o.y1; });          // a line runs through another name
  const on = (s, box) => { let sum = s.over; for (const [q, o] of box) if (q !== s.p) sum += cut(s, o) * 8 + (across(s, o) ? 50 : 0) + (across(o, s) ? 50 : 0); return sum; }, best = (list, box) => d3.least(list, s => on(s, box) + s.far);
  const key_ = R.places.map(d => d.out ? "-" : d.state).join() + (state.busy ? "~" : "");          // two quick rounds while the reader drags, five at rest
  if (map.key !== key_) {
    map.key = key_;
    const named = [...order.filter(rank).reverse(), ...order.filter(p => !rank(p) && FAMOUS.has(town(p)) && (size.map > 680 || town(p) === "Zermatt" || !size.slim && town(p) === "Zürich"))], list = new Map(named.map(p => [p, spots(p, !rank(p))])), box = map.fixed = new Map();
    for (let pass = 0; pass < (state.busy ? 2 : 5); pass++) for (const p of named) box.set(p, best(list.get(p), box));
    // two names in each other's way: try every spot of the one, let the others answer, keep what is best for all
    const total = box => d3.sum(named, p => (rank(p) ? 3 : 1) * Math.min(300, on(box.get(p), box)) + box.get(p).far);
    if (!state.busy && named.length < (size.slim ? 16 : 26)) for (let round = 0; round < 2; round++) for (const p of named) if (on(box.get(p), box) > 50) {
      let least = total(box), found = null;
      for (const s of list.get(p)) if (s.over <= 60) {
        const next = new Map(box).set(p, s);
        for (let pass = 0; pass < 2; pass++) for (const q of named) if (q !== p && on(next.get(q), next) > 20) next.set(q, best(list.get(q), next));
        const sum = total(next); if (sum < least) { least = sum; found = next; }
      }
      if (found) for (const [q, s] of found) box.set(q, s);
    }
    for (const p of [...named].reverse()) if (on(box.get(p), box) > (box.get(p).line ? 60 : 100)) box.delete(p);
  }
  const box = new Map(map.fixed);
  for (const p of must) if (!box.has(p) || box.get(p).small) { box.delete(p); const s = best(spots(p, false), box); for (const [q, o] of box) if (!must.includes(q) && cut(s, o) > 12) box.delete(q); box.set(p, s); }          // the chosen place always has its name
  map.boxes = [...box.values()];
  map.names.selectAll("text").data(map.boxes, d => d.p).join("text").attr("class", d => `${R.places[d.p].state}${quiet(d.p) ? " quiet" : ""}`).attr("x", d => d.x).attr("y", d => d.y).text(d => d.small ? town(d.p) : PLACES[d.p].name);
  map.lines.selectAll("line").data(map.boxes.filter(d => d.line), d => d.p).join("line").attr("class", d => R.places[d.p].state).attr("x1", d => map.at[d.p][0]).attr("y1", d => map.at[d.p][1]).attr("x2", d => d.line[0]).attr("y2", d => d.line[1]);
  drawHeights(R);
  const show = map.over ?? (open !== null && out(open) ? null : open), line = $("#picked"), key = [show, map.chosen, ages(), show === null ? "" : Object.values(R.places[show].then).join() + Object.values(R.places[show].now).join(), open].join();
  if (map.line === key) return;
  map.line = key;
  if (show === null) { line.textContent = "Choose a dot or a name to see how many winters were good."; return; }
  const d = R.places[show], b = document.createElement("button"), says = document.createElement("span");
  says.innerHTML = `${map.chosen || show !== open ? "" : "For example "}<b>${PLACES[show].name}</b>, ${d3.format(",")(PLACES[show].altitude)} m: ${d.state === "short" ? "not measured well enough for this rule." : `${d.then.good} of ${d.then.all} winters ${d.then.good === 1 ? "was" : "were"} good in ${years("then")}, ${d.now.good} of ${d.now.all} in ${years("now")}.`}`;
  b.className = "link"; b.id = "see"; b.textContent = "See its winters"; b.onclick = () => { set({ open: true }); later(() => goTo($(`#row-${PLACES[show].code}`))); }; if (show !== open) b.style.visibility = "hidden";          // the line keeps its shape while the mouse runs over the map
  line.replaceChildren(says, b);
}
const later = f => requestAnimationFrame(() => requestAnimationFrame(f));
let jumped = -1e4;
function goTo(e, free = 110) {                                               // a link inside the page gets its own entry in the history: the back button leads to where the reader was, with the rule as it is by then, and not off the page
  if (performance.now() - jumped > 500) { address(); history.replaceState({ jumped: true }, ""); history.pushState(null, ""); }          // once for a double click
  jumped = performance.now(); const r = e.getBoundingClientRect();
  scrollTo({ top: scrollY + r.top - free, behavior: calm.matches ? "auto" : "smooth" });
}

/* ---- a range the reader can drag: a thick line with two round ends, for years and for metres. An end moves alone, the line moves both. Arrow keys work too */
function brace(box, { keys: [a, b], upright = false, step = 1, least, low, high, name, say }) {
  const make = (tag, c) => { const e = document.createElement(tag); e.className = `${c}${upright ? " upright" : ""}`; box.append(e); return e; }, beam = make("i", "beam"), ends = [make("button", "knob"), make("button", "knob")], me = { per: 1 };
  const put = (i, v) => i ? { [b]: Math.min(high(), Math.max(state[a] + least, v)) } : { [a]: Math.max(low(), Math.min(state[b] - least, v)) };
  const drag = (e, move) => {
    let from = null, was;
    e.begin = ev => { from = upright ? ev.clientY : ev.clientX; was = [state[a], state[b]]; e.setPointerCapture(ev.pointerId); };
    e.addEventListener("pointerdown", ev => { if (ev.button) return; const far = k => { const r = k.getBoundingClientRect(); return Math.hypot(r.x + r.width / 2 - ev.clientX, r.y + r.height / 2 - ev.clientY); }, near = e.matches(".knob") ? d3.least($$(".knob", box), far) : e; near.begin(ev); near.focus({ preventScroll: true }); });
    e.addEventListener("pointermove", ev => { if (from === null) return; const by = step * Math.round(((upright ? ev.clientY : ev.clientX) - from) / me.per / step), patch = move(by, was); if (Object.keys(patch).some(k => patch[k] !== state[k])) set(patch, true); });
    for (const stop of ["pointerup", "pointercancel"]) e.addEventListener(stop, () => { if (from === null) return; from = null; set({}); });
  };
  ends.forEach((e, i) => {
    e.setAttribute("role", "slider"); e.setAttribute("aria-label", name[i]); e.dataset.end = [a, b][i]; if (upright) e.setAttribute("aria-orientation", "vertical");
    drag(e, (by, was) => put(i, was[i] + by));
    e.addEventListener("keydown", ev => { const go = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key]; if (go) { ev.preventDefault(); ev.stopPropagation(); set(put(i, state[[a, b][i]] + go * step)); } });
  });
  drag(beam, (by, was) => { const d = Math.max(low() - was[0], Math.min(high() - was[1], by)); return { [a]: was[0] + d, [b]: was[1] + d }; });
  me.lay = (per, at, across) => {                                            // per: pixels for one year or one metre. at: where both ends stand
    me.per = per;
    const [side, long, other] = upright ? ["top", "height", "left"] : ["left", "width", "top"], [p, q] = [at(state[a], 0), at(state[b], 1)];
    beam.style[side] = `${Math.min(p, q)}px`; beam.style[long] = `${Math.abs(q - p)}px`;
    ends.forEach((e, i) => { e.style[side] = `${i ? q : p}px`; if (across !== undefined) e.style[other] = `${across}px`; e.setAttribute("aria-valuemin", i ? state[a] + least : low()); e.setAttribute("aria-valuemax", i ? high() : state[b] - least); e.setAttribute("aria-valuenow", state[[a, b][i]]); e.setAttribute("aria-valuetext", say(state[[a, b][i]])); });
    if (across !== undefined) { beam.style[other] = `${across - 2.5}px`; beam.style[upright ? "width" : "height"] = "5px"; }
  };
  return me;
}

/* ---- every place at its altitude, beside the map. On a phone the strip lies under it */
const altitudes = {};
function buildHeights() {
  const box = $("#heights"), slim = size.slim, long = slim ? size.full : Math.round(size.map * T.map.height / 1000), svg = d3.select("#heights svg").attr("height", slim ? 66 : long).html(""), r = slim ? 3.4 : 4.1;
  const at = d3.scaleLinear([WHOLE.low, WHOLE.high], slim ? [8, long - 8] : [long - 10, 34]), middle = slim ? 30 : 42, put = [];
  d3.range(P).forEach(p => {                                                 // places at the same altitude stand side by side
    const a = at(PLACES[p].altitude), off = [0, 1, -1, 2, -2, 3, -3, .5, -.5, 1.5, -1.5, 2.5, -2.5].map(k => middle + k * (r * (slim ? 1.7 : 1.9))).find(c => !put.some(o => Math.hypot(o[0] - a, o[1] - c) < 2 * r)) ?? middle;
    put.push([a, off]);
  });
  Object.assign(altitudes, { at, slim, long, dots: put.map(([a, c]) => slim ? [a, c] : [c, a]) });
  altitudes.g = svg.append("g"); altitudes.t = svg.append("g");
  if (!slim) svg.append("text").attr("x", 0).attr("y", 13).text("Altitude");
  const near = d3.Delaunay.from(altitudes.dots), find = e => { const [x, y] = d3.pointer(e, svg.node()), p = near.find(x, y); return Math.hypot(x - altitudes.dots[p][0], y - altitudes.dots[p][1]) < 14 ? p : null; };
  svg.on("click", e => { const p = find(e); if (p !== null) pick(p); }).on("pointermove", e => { if (e.pointerType === "mouse") point(find(e)); }).on("pointerleave", () => point(null));
  for (const e of $$(".beam, .knob", box)) e.remove();
  altitudes.brace = brace(box, { keys: ["low", "high"], upright: !slim, step: STEP, least: STEP, low: () => WHOLE.low, high: () => WHOLE.high, name: ["Places from this altitude", "Places below this altitude"], say: v => `${metres(v)} metres` });
}
function drawHeights(R) {
  const { at, slim, dots, long } = altitudes, on = map.over ?? state.place;
  altitudes.brace.lay(slim ? (long - 16) / (WHOLE.high - WHOLE.low) : -(long - 44) / (WHOLE.high - WHOLE.low), v => at(v), 8);
  altitudes.g.selectAll("circle").data(d3.range(P).sort((a, b) => (a === on) - (b === on)), p => p).join("circle").attr("class", p => `dot ${R.places[p].state}${R.places[p].out ? " out" : ""}${p === on ? " near" : ""}`).attr("cx", p => dots[p][0]).attr("cy", p => dots[p][1]).attr("r", slim ? 3.4 : 4.1).order();
  const middle = v => at(v) + (!slim ? 0 : at(v) < 34 ? 22 : at(v) > long - 34 ? -22 : 0), near = (a, b) => Math.abs(middle(a) - middle(b)) < (slim ? 56 : 18);          // near an end of the strip, a number stands beside its place
  const mine = [state.low > WHOLE.low && state.low, state.high < WHOLE.high && state.high].filter(Boolean), ticks = [500, 1500, 2500].filter(v => !mine.some(m => near(m, v)));
  if (slim && mine.length === 2 && near(...mine)) mine.splice(0, 2, [...mine]);
  altitudes.t.selectAll("text").data([...ticks.map(v => ({ v, text: `${metres(v)} m` })), ...mine.map(v => Array.isArray(v) ? { v: (v[0] + v[1]) / 2, text: `${metres(v[0])}–${metres(v[1])} m`, mine: true } : { v, text: `${metres(v)} m`, mine: true })]).join("text").attr("class", d => d.mine ? "strong" : null).text(d => d.text)
    .attr("text-anchor", d => slim ? at(d.v) < 34 ? "start" : at(d.v) > long - 34 ? "end" : "middle" : "end").attr("x", d => slim ? Math.max(0, Math.min(long, at(d.v))) : 112).attr("y", d => slim ? 64 : at(d.v) + 5);
}

/* ---- the wall: one row per place, one bar per good winter, in groups */
const BANDS = [["a1500", "From 1,500 m", 1500], ["a1000", "1,000 to 1,499 m", 1000], ["a0", "Below 1,000 m", 0]], band = p => BANDS.find(b => PLACES[p].altitude >= b[2])[0];
const wall = {}, GROUPS = ["safe", "lost", "new", "never", "short", "one", ...BANDS.map(b => b[0])];          // "one": sorted by change or by name, all places stand in one list
function buildWall() {
  $("#years").innerHTML = `<div class="period"><span class="a"></span><span class="between">between</span><span class="b"></span></div><em>then</em><em>now<small></small></em>`;
  const box = $("#years .period"), first = T.winters[0], last = T.winters[1];
  wall.braces = [brace(box, { keys: ["then0", "then1"], least: LEAST - 1, low: () => first, high: () => state.now0 - 1, name: ["First winter of the first period", "Last winter of the first period"], say: season }),
    brace(box, { keys: ["now0", "now1"], least: LEAST - 1, low: () => state.then1 + 1, high: () => last, name: ["First winter of the second period", "Last winter of the second period"], say: season })];
  wall.cells ??= PLACES.map((d, p) => {
    const row = document.createElement("button");
    Object.assign(row, { className: "row", id: `row-${d.code}` }); row.dataset.code = d.code;
    row.innerHTML = `<span class="name"><b>${d.name}${d.note ? "*" : ""}</b><i>${metres(d.altitude)} m</i></span><svg aria-hidden="true" preserveAspectRatio="none"><path class="poor"/><path class="good"/></svg><em class="past"></em><em class="current"></em>`;
    row.onclick = () => state.open && state.place === p ? shut() : choose(p);
    row.onpointerenter = e => { if (e.pointerType === "mouse") point(p); }; row.onpointerleave = () => point(null);
    return { row, svg: $("svg", row), poor: $(".poor", row), good: $(".good", row), past: $(".past", row), current: $(".current", row), beside: $(".name i", row) };
  });
  wall.groups ??= Object.fromEntries(GROUPS.map(k => {
    const g = document.createElement("section"), one = BANDS.find(b => b[0] === k);
    g.className = `group ${k}`;
    g.innerHTML = one ? `<div class="sum"><div><h3>${one[1]}</h3><p></p><button class="link"></button></div><svg role="img" preserveAspectRatio="none"><path class="poor"/><path/></svg><em class="past"></em><em class="current"></em></div><div class="rows"></div>` : `<h3></h3><div class="rows"></div>`;
    if (one) $(".link", g).onclick = e => { const open = e.currentTarget.getAttribute("aria-expanded") === "true"; set({ unfold: open ? state.unfold.filter(o => o !== k) : [...new Set([...state.unfold, k])], ...(open && state.open && band(state.place) === k ? { open: false } : {}) }); };
    $("#groups").append(g);
    return [k, { box: g, head: $("h3", g), rows: $(".rows", g) }];
  }));
  for (const c of wall.cells) c.svg.setAttribute("viewBox", `0 0 ${size.bars} 22`);
  wall.ages = null;
}
function layYears() {                                                        // where every winter stands: the two periods are set apart by a gap and have tall bars
  wall.ages = ages();
  const { step, bar, at, gap } = size, box = $("#years .period"), mark = (c, a, b, text) => { const e = $(c, box), room = at(b) + bar - at(a); e.textContent = text; e.style.left = `${at(a)}px`; e.style.width = `${room}px`; e.hidden = room < 60; };
  wall.tall = d3.range(W).map(w => PERIOD.then.includes(w) || PERIOD.now.includes(w) ? 22 : 9);
  const [a, b, c, d] = [PERIOD.then[0], PERIOD.then.at(-1), PERIOD.now[0], PERIOD.now.at(-1)];
  mark(".a", a, b, years("then")); mark(".b", c, d, years("now")); for (const e of [$(".a", box), $(".b", box)]) e.hidden = false; $(".between", box).hidden = c - b < 2; if (c - b > 1) mark(".between", b + 1, c - 1, "between");
  wall.braces.forEach((brace, i) => brace.lay(step, (year, end) => (year - T.winters[0]) * step + (end ? bar : 0) + 2 * gap * i));
}

const tenth = t => { const r = Math.round(100 * t.share) / 10; return (r >= state.of10 && !t.pass ? r - .1 : r).toFixed(1); };      // 6.96 does not pass "7 of 10", so it says 6.9, not 7.0
const told = t => t.few ? "–" : state.show === "days" ? String(Math.round(t.mean)) : tenth(t).replace(".0", "");          // the two numbers beside the bars: good winters of ten, or days of snow per winter
const moved = r => !r.then.few && !r.now.few ? Math.round(10 * (told(r.now) - told(r.then))) / 10 : 0;     // from the numbers as printed, so a reader who subtracts gets the same
const barAt = (w, t, h = 22) => `M${size.at(w).toFixed(2)},${(h - t).toFixed(2)}h${size.bar.toFixed(2)}v${t.toFixed(2)}h${(-size.bar).toFixed(2)}z`;
function drawWall(R) {
  const { places } = R, inDays = state.show === "days", full_ = span(state.from, state.to), measure = t => inDays ? t.mean : t.share;
  const how = { status: () => 0, altitude: () => 0, change: (a, b) => (places[a].state === "short") - (places[b].state === "short") || moved(places[a]) - moved(places[b]) || measure(places[a].now) - measure(places[a].then) - measure(places[b].now) + measure(places[b].then), name: (a, b) => PLACES[a].name.localeCompare(PLACES[b].name, "de") }[state.sort];
  if (wall.ages !== ages()) layYears();
  if (!state.busy || !wall.order) {                                          // while the reader drags, no row changes its group and none disappears
    wall.order = d3.range(P).sort((a, b) => how(a, b) || a - b); wall.kind = places.map(d => d.state); wall.gone = places.map(d => d.out); wall.seen = new Set();
    wall.home = state.sort === "status" ? wall.kind : state.sort === "altitude" ? PLACES.map((_, p) => band(p)) : wall.kind.map(() => "one");
  }
  wall.cells.forEach((c, p) => {
    const r = places[p], poor = [], good = [];
    for (let w = 0; w < W; w++) if (R.counts[p * W + w]) (R.deep[p * W + w] >= days() ? good : poor).push(w);
    if (good.length || r.state === "short" || p === state.place || p === wall.kept) wall.seen.add(p);
    const tall = w => inDays ? Math.max(.6, 22 * R.deep[p * W + w] / full_) : wall.tall[w], key = [wall.ages, size.bars, good.map(w => w + ":" + tall(w).toFixed(1)).join(), poor.map(w => w + ":" + tall(w).toFixed(1)).join()].join("|");
    if (c.drawn !== key) { c.drawn = key; c.good.setAttribute("d", good.map(w => barAt(w, tall(w))).join("")); c.poor.setAttribute("d", poor.map(w => barAt(w, tall(w))).join("")); }
    Object.assign(c.row.dataset, { state: r.state, then: `${r.then.good}/${r.then.all}`, now: `${r.now.good}/${r.now.all}` }); c.row.classList.toggle("out", r.out);
    c.past.textContent = told(r.then); c.current.textContent = told(r.now);
    const by = moved(r), beside = state.sort !== "change" ? `${metres(PLACES[p].altitude)} m` : r.state === "short" ? "–" : `${by < 0 ? "−" : by > 0 ? "+" : ""}${Math.abs(by)}`; if (c.beside.textContent !== beside) c.beside.textContent = beside;          // what the list is sorted by stands beside the name
    c.row.setAttribute("aria-expanded", state.open && p === state.place);
    c.row.setAttribute("aria-label", `${PLACES[p].name}, ${PLACES[p].altitude} metres, ${SAY(r.state)}. Good winters then ${r.then.good} of ${r.then.all}, now ${r.now.good} of ${r.now.all}`);
  });
  const one = state.sort === "change" || state.sort === "name", bands = state.sort === "altitude", there = wall.order.filter(p => !wall.gone[p]), quiet = p => one || wall.kind[p] === "never" || wall.kind[p] === "short", full = there.filter(p => wall.seen.has(p)), few = size.slim && !state.all ? new Set(full.filter(quiet).slice(0, one ? 3 * FEW : FEW)) : null;
  const unfolded = k => state.unfold.includes(k) || state.open && state.place !== null && band(state.place) === k || wall.kept !== null && wall.kept !== undefined && band(wall.kept) === k;
  const shown = new Set(bands ? there.filter(p => unfolded(band(p))) : state.all ? there : full.filter(p => !few || !quiet(p) || few.has(p) || p === state.place || p === wall.kept)), rest = there.length - shown.size, empty = there.length - full.length;
  for (const k of GROUPS) {
    const g = wall.groups[k], mine = there.filter(p => wall.home[p] === k), is = d3.range(P).filter(p => places[p].state === k && !places[p].out), miss = k === "lost" || k === "never" ? is.filter(p => close(places[p].now)).length : 0;
    g.box.hidden = !mine.length;
    if (BANDS.some(b => b[0] === k)) { if (mine.length) drawBand(R, g, d3.range(P).filter(p => band(p) === k && !places[p].out), unfolded(k)); }
    else {
      const text = k === "one" ? state.sort === "change" ? `The largest loss first, in ${inDays ? "days of snow per winter" : "good winters of ten"}` : "From A to Z" : `${R.n(k)} ${SAY(k).replace("snow-safe neither", "neither")}`, mean = when => d3.mean(is, p => 10 * places[p][when].share)?.toFixed(1), note = (c, t) => Object.assign(document.createElement("span"), { className: c, textContent: t });
      const by = !miss ? "" : `${miss === R.n(k) ? miss === 1 ? "it misses" : `all ${miss} miss` : `${miss} of them ${miss === 1 ? "misses" : "miss"}`} by one winter`, fell = k === "never" && is.length > 1 && mean("then") > mean("now") ? `but on average they fell from ${mean("then")} good winters of ten to ${mean("now")}` : "";
      if (g.said !== text + by + fell) { g.said = text + by + fell; g.head.replaceChildren(text, ...(by ? [note("miss", by)] : []), ...(fell ? [note("fall", fell)] : [])); }
    }
    const nodes = mine.filter(p => shown.has(p)).flatMap(p => state.open && p === state.place ? [wall.cells[p].row, panel] : [wall.cells[p].row]), keep = new Set(nodes);
    for (const c of [...g.rows.children]) if (!keep.has(c)) c.remove();
    nodes.forEach((n, i) => { if (g.rows.children[i] !== n) g.rows.insertBefore(n, g.rows.children[i] || null); });
  }
  panel.hidden = !state.open;
  $("#more").hidden = bands || !state.all && !rest; $("#more").textContent = state.all ? size.slim ? "Show fewer places" : "Hide the places without a good winter" : rest === empty ? `Show the other ${some(rest)}: not one good winter since 1961` : `Show the other ${some(rest)}`;
  for (const b of $$("[data-sort]")) b.setAttribute("aria-pressed", b.dataset.sort === state.sort);
  for (const b of $$("[data-show]")) b.setAttribute("aria-pressed", b.dataset.show === state.show);
  const unit = inDays ? "days per winter" : "good winters of ten", drag = "Drag the ends of the thick lines to compare other years.";
  $("#wall-title").textContent = inDays ? "Every winter since 1961" : "Every good winter since 1961"; $("#years small").textContent = unit;
  const says = (bands ? inDays ? `The height of a bar is the average number of days with at least ${state.cm} cm. A full bar would be all ${full_} days.` : "The height of a blue bar is the share of the measured places with a good winter." : inDays ? `The higher a bar, the more days with at least ${state.cm} cm. A full bar is all ${full_} days. <b class="is-snow">Blue</b> is a good winter, grey is not, a gap was not measured well enough. Choose a place to see its days.` : `<b class="is-snow">Blue</b> is a good winter, a grey bar is not, a gap was not measured well enough. Small bars are outside the two periods. Choose a place to see its days.`) + ` ${drag}${whole() || !R.n("short") ? "" : ` ${some(R.n("short"))} ${R.n("short") === 1 ? "is" : "are"} not counted with these choices, because too little was measured.`}${PERIOD.then.length === PERIOD.now.length ? "" : ` <button class="link" id="fair">${PERIOD.then.length} winters against ${PERIOD.now.length}: is that fair?</button>`}${size.slim ? ` The two numbers are ${unit}${bands ? ", on average" : ""}, then and now.` : ""}`;
  if (wall.says !== says) { wall.says = says; $("#wall-says").innerHTML = says; }
  $("#star").hidden = !wall.cells.some((c, p) => PLACES[p].note && c.row.isConnected);
  $("#find").value = map.chosen && state.place !== null ? PLACES[state.place].code : "";
}
/* All places of one altitude in one row: for every winter the share of places with a good winter, or their average days of snow */
function drawBand(R, g, is, open) {
  const inDays = state.show === "days", H = 64, full = span(state.from, state.to), good = [], rest = [], takes = is.filter(p => R.places[p].state !== "short"), mean = when => { if (!takes.length) return "–"; const v = d3.mean(takes, p => inDays ? R.places[p][when].mean : 10 * R.places[p][when].share), text = v.toFixed(inDays ? 0 : 1).replace(".0", ""); return v && text === "0" ? inDays ? "<1" : "<0.1" : text; }, n = when => takes.filter(p => R.places[p][when].pass).length;
  for (let w = 0; w < W; w++) {
    const all = is.filter(p => R.counts[p * W + w]);
    if (!all.length) continue;
    const t = H * (inDays ? d3.mean(all, p => R.deep[p * W + w]) / full : all.filter(p => R.deep[p * W + w] >= days()).length / all.length);
    if (t) good.push(barAt(w, t, H));
    rest.push(`M${size.at(w).toFixed(2)},0h${size.bar.toFixed(2)}v${(H - t).toFixed(2)}h${(-size.bar).toFixed(2)}z`);
  }
  const svg = $(".sum svg", g.box), [back, front] = $$(".sum path", g.box);
  svg.setAttribute("viewBox", `0 0 ${size.bars} ${H}`); back.setAttribute("d", rest.join("")); front.setAttribute("d", good.join("")); front.setAttribute("class", inDays ? "snowy" : "good");
  const peaks = is.filter(p => PLACES[p].mountain).length; $(".sum p", g.box).innerHTML = `${some(is.length)}${peaks ? `, ${peaks} on mountains` : ""}<br>Snow-safe: ${n("then")} then, ${n("now")} now`; $(".sum .past", g.box).textContent = mean("then"); $(".sum .current", g.box).textContent = mean("now");
  const b = $(".sum .link", g.box); b.textContent = open ? is.length === 1 ? "Hide it" : "Hide them" : is.length === 1 ? "Show it" : `Show all ${is.length}`; b.setAttribute("aria-expanded", open);
  svg.setAttribute("aria-label", `${g.head.textContent}: on average ${mean("then")} ${inDays ? "days per winter" : "good winters of ten"} in ${years("then")}, ${mean("now")} in ${years("now")}`);
}

function pick(p) { map.chosen = true; const a = PLACES[p].altitude, floor = STEP * Math.floor(a / STEP); set({ place: p, ...(out(p) ? { low: Math.min(state.low, floor), high: Math.max(state.high, floor + STEP) } : {}) }); }          // on the map or in "Find a place": it opens only with "See its winters", nothing happens out of sight. A place outside the chosen altitudes widens them just enough
function choose(p) { map.chosen = true; set({ place: p, open: true }); }          // at the start Davos is only an example on the map: details come on demand
function shut() { const p = state.place; if (!state.open) return; held = wall.cells[p].row; set({ place: null, open: false }); wall.kept = p; later(() => wall.cells[p].row.focus({ preventScroll: true })); }          // the closed row stays until the next change, also without a good winter

/* ---- one place: what is the matter, its 66 winters day by day, one winter as a curve. One panel that moves to the open row */
let panel;
const inside = what => $(what, panel);
function doubt(R, p) {                                                      // passes only with the days that its station counts more than its neighbours suggest, or nobody can say
  const d = PLACES[p], r = R.places[p];
  return !!d.extra && !r.now.few && r.now.pass && !without(R, p).startsWith("Even");
}
function without(R, p) {                                                   // Davos counts more days since 2007 than its neighbours suggest: does it pass the reader's rule without them? Measured only for 30 cm and the experts' dates
  const d = PLACES[p], r = R.places[p];
  if (!d.extra || r.now.few) return "";                                    // null: nobody knows
  if (["cm", "from", "to"].some(k => state[k] !== EXPERTS[k])) return `So ${d.name} may look better than it is. We measured this only for 30 cm and the experts’ dates.`;
  const real = PERIOD.now.filter(w => R.counts[p * W + w]).map(w => Math.max(0, R.deep[p * W + w] - (w + T.winters[0] >= d.extra[1] ? d.extra[0] : 0))), most = nth(real, asked(real.length));
  const it = `${d.name} ${recent() ? "would" : "would have"}`, be = recent() ? "be" : "been";
  return most >= days() ? `Even without these ${d.extra[0]} days, ${it} ${be} snow-safe by this rule.` : `Without these ${d.extra[0]} days, ${r.now.pass ? `${it.replace("would", "would not")} ${be} snow-safe by this rule, only by one with ${PARAMS.days.say(most)}.` : most < days() / 2 ? `${d.name} would miss this rule by even more.` : `${d.name} would pass a rule with ${PARAMS.days.say(most)}, but not with ${limits(p, "now", R).days}.`}`;
}
function drawPlace(R) {
  const p = state.place;
  if (!state.open) return;
  const d = PLACES[p], r = R.places[p], say = (n, t) => `${n}\u00a0of\u00a0${t.all}`;
  panel.className = `place is-${r.state}${doubt(R, p) ? " is-doubt" : ""}${size.full < 700 ? " slim-place" : ""}`;
  inside("#verdict-title").innerHTML = (doubt(R, p) && r.state !== "short" ? `${d.name} ${recent() ? "is" : "was"} snow-safe by this rule, but its snow record is doubtful` : r.state === "never" ? !d.note && 10 * r.then.share >= 2 && 2 * r.now.share < r.then.share ? `${d.name} was not snow-safe, and lost ${r.now.good ? "most of" : "all"} its good winters` : recent() ? `${d.name} was not snow-safe then, and is not now` : `${d.name} was ${SAY("never")}` : `${d.name} ${recent() ? "is" : "was"} ${SAY(r.state)}`).replace(/snow-safe/g, `<span class="whole">snow-safe</span>`);
  inside("#verdict").textContent = r.state === "short" ? `Only ${r.then.all} winters in ${years("then")} and ${r.now.all} in ${years("now")} were measured well enough between these dates.` : `${say(r.now.good, r.now)} winters ${r.now.good === 1 ? "was" : "were"} good in ${years("now")}. The rule asks for ${state.of10}\u00a0of\u00a010. In ${years("then")} it was ${say(r.then.good, r.then)}.`;
  const note = inside("#note"), tries = inside("#tries");
  note.hidden = !d.note; note.textContent = [d.note, without(R, p)].filter(Boolean).join(" ").replace("Careful: ", "");
  if (d.note) note.prepend(Object.assign(document.createElement("b"), { textContent: "* Careful: " }));
  inside("#every-rule").textContent = `See every rule that makes ${d.name} snow-safe`;
  const most = limits(p, "now", R), of10 = Math.floor(10 * r.now.share + 1e-9), offer = r.state === "short" ? [] : [["days", most.days], ["cm", most.cm], ["of10", of10]].filter(([k, v]) => v >= value(k) / 2 && v !== value(k));       // "passes with 1 of 10" helps nobody
  inside("#tries-title").textContent = r.state === "short" ? "No answer for these dates" : r.now.pass ? `How strict could the rule be for ${d.name}?` : `What would make ${d.name} snow-safe?`;
  inside("#tries-say").textContent = r.state === "short" ? "" : r.now.pass ? offer.length ? `With any one of these numbers it ${recent() ? "is still" : "was"} snow-safe. Try it:`.replace("any one of these numbers", offer.length > 1 ? "any one of these numbers" : "this number") : "No number of the rule can be stricter." : offer.length ? `An easier rule. ${offer.length > 1 ? "One of these numbers" : "This number"} is enough. Try it:` : "No small change of the rule is enough.";
  tries.dataset.none = offer.length || r.state === "short" || r.now.pass ? "" : "Not even half the snow depth, half the days or half the good winters.";
  tries.replaceChildren(...offer.flatMap(([key, v], i) => {
    const b = document.createElement("button");
    b.textContent = key === "of10" ? `${v} of 10 winters` : PARAMS[key].say(v); b.dataset.try = key;
    b.onclick = () => set({ [key]: v, active: key });
    return [b, `instead of ${value(key)}`];
  }), tries.dataset.none);
  const daily = state.view === "daily";
  for (const b of $$("[data-view]", panel)) b.setAttribute("aria-pressed", b.dataset.view === state.view);
  inside("#days").style.display = daily ? "" : "none"; inside("#per-winter").style.display = daily ? "none" : "";
  daily ? drawDays(R, p) : drawTrend(R, p); drawWinter(R, p);
}

function runs(i, test) {                                                    // stretches of days for which test() holds, as [first, last + 1]
  const out = [];
  let start = -1;
  for (let q = 0; q <= S; q++) { const yes = q < S && test(SNOW[i * S + q], q); if (yes && start < 0) start = q; if (!yes && start >= 0) { out.push([start, q]); start = -1; } }
  return out;
}

/* a label of the rule in a chart: a filled box, as in the sentence. Two small arrows say which way it can be dragged */
function tag(g, text, x, y, anchor = "start", way = "") {
  const l = width(text, "s1", 800) + 14 + (way ? 14 : 0), a = anchor === "end" ? x - l : anchor === "middle" ? x - l / 2 : x;
  g.select(".tag").attr("x", a).attr("y", y - 11).attr("width", l).attr("height", 22);
  g.select(".in-tag").attr("x", a + 7).attr("y", y + 5).text(text);
  if (way) g.select(".in-sign").attr("d", way === "up" ? `M${a + l - 16},${y - 2}h9l-4.5,-6zM${a + l - 16},${y + 2}h9l-4.5,6z` : `M${a + l - 13},${y - 4.5}v9l-5,-4.5zM${a + l - 10},${y - 4.5}v9l5,-4.5z`);
  return l;
}
const grip = (svg, name) => svg.append("g").attr("class", `grip ${name}`).call(g => { g.append("line"); g.append("rect").attr("class", "tag"); g.append("text").attr("class", "in-tag"); g.append("path").attr("class", "in-sign"); g.append("rect").attr("class", "hit along"); g.append("rect").attr("class", "hit"); });
/* Dragging that leaves scrolling alone: a mouse starts at once, a finger only once it moves sideways. A tap counts as a click */
function slide(node, move, end) {
  let from = null, on = false;
  const take = e => { on = true; node.setPointerCapture(e.pointerId); move(e); };
  node.addEventListener("pointerdown", e => { if (e.button) return; from = e.clientX; if (e.pointerType === "mouse") take(e); });
  node.addEventListener("pointermove", e => { if (on && !e.buttons) { from = null; on = false; return end(); } if (from !== null && (on || Math.abs(e.clientX - from) > 7)) take(e); });
  node.addEventListener("pointerup", e => { if (from === null) return; if (!on) move(e); from = null; on = false; end(); });
  node.addEventListener("pointercancel", () => { if (on) end(); from = null; on = false; });
}

const strip = {};
function drawDays(R, p) {
  const high = size.slim ? 190 : 216, right = size.slim ? 0 : 100, svg = d3.select(inside("#days")), y = strip.y = d3.scaleLinear([0, S], [6, high - 6]), { at, bar, bars } = size;
  svg.attr("height", high + 26);
  if (!strip.built) {
    strip.built = true;
    for (const c of ["outside", "some", "good"]) svg.append("path").attr("class", c);
    slide(svg.append("rect").attr("class", "listen").node(), e => { const x = d3.pointer(e, svg.node())[0]; set({ winter: T.winters[0] + d3.least(d3.range(W), w => Math.abs(size.at(w) + size.bar / 2 - x)) }, true); }, () => set({}));
    svg.append("rect").attr("class", "frame"); svg.append("text").attr("class", "season strong").attr("text-anchor", "middle");
    for (const key of ["from", "to"]) grip(svg, key).call(d3.drag().container(svg.node()).on("start", () => set({ active: key })).on("drag", e => set({ [key]: Math.round(strip.y.invert(e.y)) - (key === "to") }, true)).on("end", () => set({})));
  }
  const paths = { outside: "", some: "", good: "" }, box = (w, a, b) => `M${at(w).toFixed(1)},${y(a).toFixed(1)}h${bar.toFixed(1)}V${y(b).toFixed(1)}h${(-bar).toFixed(1)}z`;
  for (let w = 0; w < W; w++) {
    const i = p * W + w, leapYear = leap(T.winters[0] + w), kind = R.counts[i] && R.deep[i] >= days() ? "good" : "some";
    for (const [a, b] of runs(i, (v, q) => v !== MISSING && v >= state.cm || q === LEAP && !leapYear && SNOW[i * S + q - 1] !== MISSING && SNOW[i * S + q - 1] >= state.cm)) {
      const from = Math.max(a, state.from), to = Math.min(b, state.to + 1);                                    // blue only between the two dates: these days count
      if (from < to) paths[kind] += box(w, from, to);
      if (a < Math.min(b, state.from)) paths.outside += box(w, a, Math.min(b, state.from));
      if (b > Math.max(a, state.to + 1)) paths.outside += box(w, Math.max(a, state.to + 1), b);
    }
  }
  for (const k in paths) svg.select(`path.${k}`).attr("d", paths[k]);
  svg.select(".listen").attr("width", bars).attr("height", high);
  const w = state.winter - T.winters[0], mid = at(w) + bar / 2;
  const edge = size.slim ? 1.6 : 3, label = `${season(state.winter)}: ${R.counts[p * W + w] ? some(R.deep[p * W + w], "day", "days") : "not measured"}`, half = width(label, "s1", 800) / 2;
  svg.select(".frame").attr("x", at(w) - edge).attr("width", bar + 2 * edge).attr("y", 0).attr("height", high);
  svg.select(".season").attr("x", Math.max(half, Math.min(bars + right - half, mid))).attr("y", high + 18).text(label);
  const a = y(state.from), b = y(state.to + 1), out = size.slim ? 11 : Math.max(0, 24 - (b - a)) / 2, first = Math.max(11, a - out), last = Math.max(first + 24, b + out);          // two dates close together: their labels step aside
  for (const [key, line, label] of [["from", a, first], ["to", b, last]]) {
    const g = svg.select(`.grip.${key}`), x = size.slim ? 0 : bars + 12, l = tag(g, short(date(state[key])), x, label, "start", "up");
    g.select("line").attr("x1", 0).attr("x2", size.slim ? bars : x).attr("y1", line).attr("y2", line);
    g.select(".hit:last-child").attr("x", size.slim ? 0 : bars).attr("width", l + 14).attr("y", label - 20).attr("height", 40);
    g.select(".along").attr("width", size.slim ? 0 : bars).attr("y", line - 7).attr("height", 14);
  }
  inside("#days-help").innerHTML = `One column is one winter, from 1\u00a0November down to 30\u00a0April. A mark is a day with at least ${state.cm} cm: <i class="dab good"></i> in a good winter, <i class="dab some"></i> in one that is not. Days outside the two dates do not count. Drag the dates, or choose a winter.`;
}

/* The same 66 winters as numbers of days, with a straight line through them and how sure it is */
const yearly = {};
function spread(df) {                                                       // Student's t: how many standard errors hold 95 of 100 cases. The area under the curve, added up
  const n = 2000, f = i => Math.cos(i / n * Math.PI / 2) ** (df - 1), sum = [0];
  for (let i = 1; i <= n; i++) sum.push(sum[i - 1] + (f(i - 1) + f(i)) / 2);
  const goal = .95 * sum[n], k = d3.bisectLeft(sum, goal);
  return Math.sqrt(df) * Math.tan((k - 1 + (goal - sum[k - 1]) / (sum[k] - sum[k - 1])) / n * Math.PI / 2);
}
function trend(p, R) {                                                      // like change() in src/definitions.py: winters that resemble the one before them count for fewer, so the interval gets wider
  const x = d3.range(W).filter(w => R.counts[p * W + w]), y = x.map(w => R.deep[p * W + w]), n = x.length;
  if (PLACES[p].note) return { why: "No trend line: this record has a break, and a line would run straight through it. The note below says more." };
  const hole = d3.max(d3.pairs(x), ([a, b]) => b - a - 1) || 0;
  if (n < 20) return { why: "Too few winters were measured for a trend." };
  if (hole > 10) return { why: `No trend line: ${hole} winters in a row were not measured well enough.` };
  const mx = d3.mean(x), my = d3.mean(y), far = d3.sum(x, v => (v - mx) ** 2), slope = d3.sum(x, (v, i) => (v - mx) * (y[i] - my)) / far, left = y.map((v, i) => v - my - slope * (x[i] - mx)), noise = d3.sum(left, v => v * v);
  const a = left.slice(0, -1), b = left.slice(1), ma = d3.mean(a), mb = d3.mean(b), alike = noise < 1e-9 ? 0 : Math.max(0, d3.sum(a, (v, i) => (v - ma) * (b[i] - mb)) / Math.sqrt(d3.sum(a, v => (v - ma) ** 2) * d3.sum(b, v => (v - mb) ** 2)) || 0), alone = n * (1 - alike) / (1 + alike);
  if (alone < 5) return { why: "These winters are too much alike for a trend." };
  const s = noise / (alone - 2), wide = spread(alone - 2), reach = wide * Math.sqrt(s / far);
  return { first: x[0], last: x[n - 1], slope: 10 * slope, low: 10 * (slope - reach), high: 10 * (slope + reach), at: w => my + slope * (w - mx), band: w => wide * Math.sqrt(s * (1 / alone + (w - mx) ** 2 / far)) };
}
function drawTrend(R, p) {
  const high = size.slim ? 190 : 216, right = size.slim ? 0 : 100, full = span(state.from, state.to), svg = d3.select(inside("#per-winter")).attr("height", high + 26), y = yearly.y = d3.scaleLinear([0, full], [high, 6]), { at, bar, bars } = size;
  if (!yearly.built) {
    yearly.built = true;
    for (const c of ["some", "good", "trend-band"]) svg.append("path").attr("class", c);
    svg.append("line").attr("class", "base"); svg.append("path").attr("class", "trend-line").attr("fill", "none"); svg.append("g").attr("class", "ends");
    slide(svg.append("rect").attr("class", "listen").node(), e => { const x = d3.pointer(e, svg.node())[0]; set({ winter: T.winters[0] + d3.least(d3.range(W), w => Math.abs(size.at(w) + size.bar / 2 - x)) }, true); }, () => set({}));
    svg.append("rect").attr("class", "frame"); svg.append("text").attr("class", "season strong").attr("text-anchor", "middle");
    grip(svg, "ask").call(d3.drag().container(svg.node()).on("start", () => set({ active: "days" })).on("drag", e => set({ days: Math.round(yearly.y.invert(e.y)) }, true)).on("end", () => set({})));
  }
  const column = good => d3.range(W).filter(w => R.counts[p * W + w] && (R.deep[p * W + w] >= days()) === good).map(w => barAt(w, Math.max(1, high - y(R.deep[p * W + w])), high)).join(""), T_ = trend(p, R), F = T_.why ? null : T_, mid = w => at(w) + bar / 2, clip = v => y(Math.max(0, Math.min(full, v)));
  svg.select("path.good").attr("d", column(true)); svg.select("path.some").attr("d", column(false));
  svg.select(".base").attr("x1", 0).attr("x2", bars).attr("y1", high).attr("y2", high); svg.select(".listen").attr("width", bars).attr("height", high);
  const line = F ? d3.range(F.first, F.last + 1) : [];
  svg.select(".trend-band").attr("d", F ? d3.area(mid, w => clip(F.at(w) - F.band(w)), w => clip(F.at(w) + F.band(w)))(line) : ""); svg.select(".trend-line").attr("d", F ? d3.line(mid, w => clip(F.at(w)))(line) : "");
  const w = state.winter - T.winters[0], edge = size.slim ? 1.6 : 3, label = `${season(state.winter)}: ${R.counts[p * W + w] ? some(R.deep[p * W + w], "day", "days") : "not measured"}`, half = width(label, "s1", 800) / 2;
  svg.select(".frame").attr("x", at(w) - edge).attr("width", bar + 2 * edge).attr("y", 0).attr("height", high);
  svg.select(".season").attr("x", Math.max(half, Math.min(bars + right - half, mid(w)))).attr("y", high + 18).text(label);
  const at_ = Math.max(half, Math.min(bars + right - half, mid(w))); svg.select(".ends").selectAll("text").data([[T.winters[0], 0, "start"], [T.winters[1], bars, "end"]].filter(([, x, end]) => end === "start" ? at_ - half > 44 : at_ + half < bars - 44)).join("text").attr("x", d => d[1]).attr("y", high + 18).attr("text-anchor", d => d[2]).text(d => d[0]);
  const g = svg.select(".grip.ask"), level = y(days()), x = size.slim ? 0 : bars + 12, l = tag(g, PARAMS.days.say(days()), x, Math.max(11, level), "start", "up");
  g.select("line").attr("x1", 0).attr("x2", size.slim ? bars : x).attr("y1", level).attr("y2", level); g.select(".hit:last-child").attr("x", size.slim ? 0 : bars).attr("width", l + 14).attr("y", level - 20).attr("height", 40); g.select(".along").attr("width", size.slim ? 0 : bars).attr("y", level - 7).attr("height", 14);
  const one = v => Math.abs(v).toFixed(1), way = v => `${one(v)} ${v < 0 ? "fewer" : "more"}`, sure = !F ? "" : F.low < 0 && F.high > 0 ? `between ${way(F.low)} and ${way(F.high)}. So it could also be chance` : `between ${F.low < 0 ? `${one(F.high)} and ${one(F.low)} fewer` : `${one(F.low)} and ${one(F.high)} more`}. So chance alone hardly explains it`;
  const flat = F && !+one(F.slope) && !+one(F.low) && !+one(F.high), since = F && T.winters[0] + F.first, says = !F ? T_.why : flat ? `No trend: hardly a day more or less since ${since}.` : `<b class="line">Trend since ${since}: ${+one(F.slope) ? `${one(F.slope)} days ${F.slope < 0 ? "fewer" : "more"} every ten winters` : "hardly any change"}.</b> With 95% confidence it is ${sure}. The grey band shows where the line could also run.`;
  inside("#days-help").innerHTML = `A column is one winter, as high as its days with at least ${state.cm} cm: <i class="dab good"></i> a good winter, <i class="dab some"></i> not a good one. ${says}`;
  svg.attr("aria-label", `Days of snow per winter in ${PLACES[p].name}. ${inside("#days-help").textContent}`);
}

const curve = {};
function drawWinter(R, p) {
  const k = state.winter - T.winters[0], i = p * W + k, w = size.curve, head = 26, h = 244, foot = 22, left = 56, leapYear = leap(state.winter), real = d3.range(S).filter(q => q !== LEAP || leapYear), row = SNOW.subarray(i * S, i * S + S);
  if (curve.of !== p) { curve.of = p; curve.top = d3.max(SNOW.subarray(p * W * S, (p + 1) * W * S), v => v === MISSING ? 0 : v); }
  const top = Math.max(curve.top, state.cm * 1.15), x = d3.scaleLinear([0, S], [left, w]), y = d3.scaleLinear([0, top], [h - foot, head + 14]), svg = d3.select(inside("#curve")).attr("height", h);
  Object.assign(curve, { x, row, leapYear }); if (!curve.held) curve.y = y; const Y = curve.y;                                                                // while the depth is dragged, the scale stands still
  if (!curve.built) {
    curve.built = true;
    for (const c of ["outside", "some", "good"]) svg.append("path").attr("class", c);
    svg.append("line").attr("class", "base"); svg.append("path").attr("class", "outline limit").attr("fill", "none"); svg.append("g").attr("class", "months"); svg.append("g").attr("class", "scale");
    svg.append("rect").attr("class", "listen").attr("tabindex", 0).attr("role", "slider").attr("aria-label", "One day of this winter. Arrow keys: left and right").on("pointermove pointerdown", e => read(Math.floor(curve.x.invert(d3.pointer(e, svg.node())[0])))).on("pointerleave", e => { if (e.pointerType === "mouse") read(null); })
      .on("keydown", e => { const go = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (go) { e.preventDefault(); e.stopPropagation(); read((curve.day ?? 91) + go, go); } });          // after a touch the day stays
    grip(svg, "depth").call(d3.drag().container(svg.node()).on("start", () => { curve.held = true; set({ active: "cm" }); }).on("drag", e => set({ cm: Math.round(curve.y.invert(e.y)) }, true)).on("end", () => { curve.held = false; set({}); }));
    for (const key of ["from", "to"]) grip(svg, `side ${key}`).call(d3.drag().container(svg.node()).on("start", () => set({ active: key })).on("drag", e => set({ [key]: Math.round(curve.x.invert(e.x)) - (key === "to") }, true)).on("end", () => set({})));
    svg.append("g").attr("class", "reading").style("display", "none").call(g => { g.append("line"); g.append("circle").attr("r", 4); });
  }
  const n = R.deep[i], ask = days(), counts = R.counts[i], good = counts && n >= ask, base = Y(0).toFixed(1);
  const block = test => real.filter(q => row[q] !== MISSING && row[q] && test(row[q], q)).map(q => `M${x(q).toFixed(1)},${base}V${Math.max(Y(row[q]), head + 2).toFixed(1)}H${(x(q + (q === LEAP - 1 && !leapYear ? 2 : 1)) + .3).toFixed(1)}V${base}z`).join(""), counted = (v, q) => v >= state.cm && q >= state.from && q <= state.to;
  svg.select("path.good").attr("d", good ? block(counted) : ""); svg.select("path.some").attr("d", good ? "" : block(counted)); svg.select("path.outside").attr("d", block((v, q) => !counted(v, q)));
  svg.select(".outline").style("stroke", "var(--context)").style("stroke-width", 1.2).attr("d", runs(i, (v, q) => v !== MISSING || q === LEAP && !leapYear).map(([a, b]) => { const pts = d3.range(a, b).filter(q => row[q] !== MISSING); return pts.length ? `M${pts.map(q => `${x(q).toFixed(1)},${Math.max(Y(row[q]), head + 2).toFixed(1)}H${x(q + (q === LEAP - 1 && !leapYear ? 2 : 1)).toFixed(1)}`).join("V").replace(/V[\d.]+,/g, "V")}` : ""; }).join(""));
  svg.select(".base").attr("x1", left).attr("x2", w).attr("y1", Y(0)).attr("y2", Y(0));
  svg.select(".months").selectAll("text").data(["Nov", "Dec", "Jan", "Feb", "Mar", "Apr"]).join("text").attr("x", (_, j) => x([15, 45, 76, 106, 136, 167][j])).attr("text-anchor", "middle").attr("y", h - 5).text(d => d);
  svg.select(".listen").attr("x", left).attr("y", head).attr("width", w - left).attr("height", h - head - foot);
  const depth = svg.select(".depth"), level = Math.max(head, Y(state.cm)), l = tag(depth, `${state.cm} cm`, 0, level, "start", "up");
  svg.select(".scale").selectAll("text").data(d3.ticks(0, Y.domain()[1], 3).filter(t => t && Math.abs(Y(t) - level) > 21)).join("text").attr("x", left - 8).attr("text-anchor", "end").attr("y", t => Y(t) + 5).text(t => `${t} cm`);
  depth.select("line").attr("x1", l).attr("x2", w).attr("y1", level).attr("y2", level); depth.select(".hit:last-child").attr("y", level - 20).attr("height", 40).attr("width", l + 6); depth.select(".along").attr("x", left).attr("width", w - left).attr("y", level - 7).attr("height", 14);
  const a = x(state.from), b = x(state.to + 1), near = b - a < 152;
  for (const [key, at, anchor, down] of [["from", a, "start", 0], ["to", b, "end", near ? 24 : 0]]) {
    const g = svg.select(`.side.${key}`), wide = tag(g, short(date(state[key])), at + (key === "from" ? -1 : 1), 12 + down, anchor, "side");
    g.select("line").attr("x1", at).attr("x2", at).attr("y1", 12 + down).attr("y2", Y(0)); g.select(".hit:last-child").attr("x", (key === "from" ? at : at - wide) - 4).attr("width", wide + 8).attr("y", down - 6).attr("height", 40); g.select(".along").attr("x", at - 6).attr("width", 12).attr("y", 24).attr("height", Y(0) - 24);
  }
  const all = real.filter(q => q >= state.from && q <= state.to);
  inside("#winter-title").textContent = `Winter ${season(state.winter)}: ${counts ? `${some(n, "day", "days")} with at least ${state.cm} cm`.replace(/(\d) /g, "$1\u00a0") : "not measured well enough"}`;
  curve.says = !counts ? `Only ${all.filter(q => row[q] !== MISSING).length} of ${all.length} days were measured.` : `${good ? "A good winter" : "Not a good winter"}. The rule asks for ${ask}${ask < state.days ? size.slim ? `: only ${ask} fit` : `, as only ${ask} days fit` : ""}.`;
  read(curve.day ?? null);                                                 // the same day in every winter, until the mouse leaves
  svg.attr("aria-label", `Snow depth in ${PLACES[p].name}, winter ${season(state.winter)}. ${curve.says}`);
  inside("#before").setAttribute("aria-disabled", k === 0); inside("#after").setAttribute("aria-disabled", k === W - 1);          // not "disabled": the button would lose the keyboard
}
function read(day, step = -1) {
  const g = d3.select(inside("#curve")).select(".reading"), { x, y, row, leapYear } = curve, says = inside("#winter-says");
  if (day === null) { curve.day = null; g.style("display", "none"); says.textContent = curve.says; return; }
  let q = Math.max(0, Math.min(S - 1, day));
  if (q === LEAP && !leapYear) q += step;
  curve.day = q;
  const v = row[q], on = date(q, state.winter), gone = v === MISSING;
  g.style("display", null).attr("transform", `translate(${x(q + .5)}, 0)`);
  g.select("line").attr("y1", 26).attr("y2", y(0)); g.select("circle").attr("cy", y(gone ? 0 : v)).style("display", gone ? "none" : null);
  says.innerHTML = `<b>${long(on)} ${on.getUTCFullYear()}: ${gone ? "not measured" : `${v} cm`}</b>`;
  d3.select(inside("#curve")).select(".listen").attr("aria-valuemin", 0).attr("aria-valuemax", S - 1).attr("aria-valuenow", q).attr("aria-valuetext", says.textContent);
}

/* ---- other rules: one number changes, the others stay. The chart is a slider too */
const other = {}, TOP_PLACES = 40;                                          // the same scale for every number of the rule, so 11 and 5 are as far apart everywhere
function drawOther(R) {
  const both = state.tab === "both", ten = state.tab === "years";
  for (const b of $$("[data-tab]")) b.setAttribute("aria-pressed", b.dataset.tab === state.tab);
  $("#outlook").style.display = both || ten ? "none" : ""; $("#windows").style.display = ten ? "" : "none"; $("#field").hidden = !both; $("#field-for").hidden = !both || state.place === null; $("#field-key").hidden = !both;
  both ? drawField(R) : ten ? drawWindows(R) : drawOutlook(R);
}

/* Thirty winters against ten is not quite fair. So: every ten winters in a row since 1961, judged by the reader's rule. The line is a slider for the second period */
const ages_ = {}, TEN = 10;
function windows(R) {
  const need = Math.ceil(TEN * T.enough[1] / (T.now[1] - T.now[0] + 1) - 1e-9), ask = days();
  return d3.range(TEN - 1, W).map(end => {
    let n = 0, pass = 0;
    for (let p = 0; p < P; p++) if (!R.places[p].out && R.places[p].state !== "short") {          // the same places as on the ticket
      let all = 0, good = 0;
      for (let w = end - TEN + 1; w <= end; w++) if (R.counts[p * W + w]) { all++; if (R.deep[p * W + w] >= ask) good++; }
      if (all >= need) { n++; if (good * 10 >= state.of10 * all) pass++; }
    }
    return { year: T.winters[0] + end, n, pass };
  });
}
function drawWindows(R) {
  const full = size.chart, tall = size.slim ? 270 : 390, left = 46, svg = d3.select("#windows").attr("height", tall + 34), all = ages_.all = windows(R), most = Math.max(TOP_PLACES, d3.max(all, d => d.pass)), label = y => { const a = y - TEN + 1; return `${a}–${Math.floor(a / 100) === Math.floor(y / 100) ? String(y).slice(2) : y}`; };
  const x = ages_.x = d3.scaleLinear([all[0].year - .5, all.at(-1).year + .5], [left, full]), y = d3.scaleLinear([0, most], [tall, 34]);
  if (!svg.select(".floor").node()) {
    svg.append("g").attr("class", "scale"); svg.append("line").attr("class", "level"); svg.append("path").attr("class", "curve-line now"); svg.append("line").attr("class", "base floor"); svg.append("g").attr("class", "ticks"); svg.append("line").attr("class", "limit");
    svg.append("circle").attr("class", "end now").attr("r", 6); svg.append("text").attr("class", "big then"); svg.append("text").attr("class", "big now");
    svg.append("g").attr("class", "handle").call(g => { g.append("rect").attr("class", "tag"); g.append("text").attr("class", "in-tag"); g.append("path").attr("class", "tag-arrow"); });
    slide(svg.append("rect").attr("class", "listen").node(), e => { const end = Math.max(state.then1 + TEN, Math.min(T.winters[1], Math.round(ages_.x.invert(d3.pointer(e, svg.node())[0])))); set({ now0: end - TEN + 1, now1: end }, true); }, () => set({}));
  }
  const flat = all.flatMap(d => [{ x: x(d.year - .5), v: d.pass }, { x: x(d.year + .5), v: d.pass }]), marks = d3.ticks(0, most, 4), on = all[state.now1 - all[0].year], cx = x(on.year);
  svg.select(".curve-line").attr("d", d3.line(d => d.x, d => y(d.v))(flat)); svg.select(".floor").attr("x1", left).attr("x2", full).attr("y1", tall).attr("y2", tall);
  svg.select(".scale").selectAll("text").data([...marks.map(t => ({ t, y: y(t) + 5 })), { t: "places", y: y(marks.at(-1)) - 12 }]).join("text").attr("x", 0).attr("y", d => d.y).text(d => d.t);
  svg.select(".scale").selectAll("line").data(marks.filter(Boolean)).join("line").attr("class", "base").attr("x1", left - 9).attr("x2", left - 3).attr("y1", t => y(t)).attr("y2", t => y(t));
  const from = Math.max(all[0].year, state.then0 + TEN - 1), to = state.then1, high = d3.max(all.filter(d => x(d.year) <= x(from) + 200 && d.year >= from), d => d.pass);          // the first period, as a level behind the line
  svg.select(".level").attr("x1", x(from - .5)).attr("x2", x(to + .5)).attr("y1", y(R.then)).attr("y2", y(R.then)); svg.select(".big.then").attr("x", x(from - .5)).attr("y", y(Math.max(high, R.then)) - 14).text(`${R.then} in ${years("then")}`);
  const text = `${on.pass} in ${label(on.year)}`, wide_ = width(text, "s3", 900) + 16, side = cx + wide_ > full ? -1 : 1, near = d3.max(all.filter(d => side < 0 ? x(d.year) <= cx + 1 && x(d.year) >= cx - wide_ : x(d.year) >= cx - 1 && x(d.year) <= cx + wide_), d => d.pass);
  svg.select(".big.now").attr("x", cx + side * 10).attr("text-anchor", side > 0 ? "start" : "end").attr("y", y(near) - 14).text(text); svg.select(".end").attr("cx", cx).attr("cy", y(on.pass)); svg.select(".limit").attr("x1", cx).attr("x2", cx).attr("y1", y(on.pass)).attr("y2", tall);
  const said = label(on.year), l = width(said, "s1", 800) + 14, box = Math.max(12 + l / 2, Math.min(full - 12 - l / 2, cx)), handle = svg.select(".handle");
  tag(handle, said, box, tall + 16, "middle"); handle.select(".tag-arrow").attr("d", `M${box - l / 2 - 4},${tall + 10}v12l-7,-6zM${box + l / 2 + 4},${tall + 10}v12l7,-6z`);
  svg.select(".ticks").selectAll("text").data((size.slim ? [1970, 1990, 2010] : [1970, 1980, 1990, 2000, 2010]).filter(t => Math.abs(x(t) - box) > l / 2 + 44)).join("text").attr("x", t => x(t)).attr("text-anchor", t => t === 1970 ? "start" : "middle").attr("y", tall + 21).text(label);
  svg.select(".listen").attr("x", left).attr("width", full - left).attr("y", 0).attr("height", tall + 34);
  const top = d3.greatest(all, d => d.pass), low = d3.min(all, d => d.pass), lows = all.filter(d => d.pass === low), lasts = all.slice(all.indexOf(lows[0])).every(d => d.pass === low), [a, b] = d3.extent(all, d => d.n);
  $("#whatif-says").textContent = `Thirty winters against ten is not quite fair. So here is every ten winters in a row since ${T.winters[0]}, judged by your rule. ${top.pass === low ? `Each time, ${some(low)} pass${low === 1 ? "es" : ""}.` : `Most places passed in ${label(top.year)}: ${top.pass}. Fewest: ${low}, in ${lows.length === 1 ? label(lows[0].year) : lasts ? `${label(lows[0].year)} and ever since` : `${label(lows[0].year)} and ${lows.length === 2 ? "once more" : `${lows.length - 1} other times`}`}.`} Each time, ${a === b ? a : `${a} to ${b}`} ${R.n("short") ? `of the ${R.all} places on your ticket` : "places"} were measured well enough. Drag in the chart to choose the second period. It starts after ${state.then1}.`;
  svg.attr("aria-label", `Places that pass in every ten winters since ${T.winters[0]}. ${text}`);
}

function drawOutlook(R) {
  const key = state.tab, a = PARAMS[key], full = size.chart, tall = size.slim ? 270 : 390, left = 46, foot = 34, svg = d3.select("#outlook").attr("height", tall + foot);
  if (!other.built) {
    other.built = true;
    svg.append("rect").attr("class", "tight"); svg.append("text").attr("class", "tight-says").attr("text-anchor", "middle"); svg.append("g").attr("class", "scale");
    for (const c of ["gone", "won", "curve-line then", "curve-line now"]) svg.append("path").attr("class", c);
    svg.append("line").attr("class", "base floor"); svg.append("g").attr("class", "ticks"); svg.append("line").attr("class", "limit");
    for (const k of ["then", "now"]) svg.append("circle").attr("class", `end ${k}`).attr("r", 6);
    for (const k of ["then", "now"]) svg.append("text").attr("class", `big ${k}`);
    svg.append("g").attr("class", "handle").call(g => { g.append("rect").attr("class", "tag"); g.append("text").attr("class", "in-tag"); g.append("path").attr("class", "tag-arrow"); });
    slide(svg.append("rect").attr("class", "listen").node(), e => set({ [state.tab]: Math.round(other.x.invert(d3.pointer(e, svg.node())[0])) }, true), () => set({}));
  }
  const others = [key, full, tall, ages(), state.low, state.high, ...Object.keys(PARAMS).filter(k => k !== key).map(k => state[k])].join();
  if (other.key !== others) {                                                // the curves depend on the four other numbers only: dragging in the chart does not calculate them again
    const line = outlook(key, R), low = a.low(), high = a.high(), all = d3.range(low, high + 1).filter(v => line.then[v - low] !== null), most = Math.max(TOP_PLACES, d3.max(all, v => Math.max(line.then[v - low], line.now[v - low])) || 0);
    const side = key === "from" || key === "to", left_ = v => key === "from" ? span(v, state.to) : span(state.from, v), open = side ? all.filter(v => left_(v) >= state.days) : all;          // with fewer days left than the rule asks for, it would be another rule: there the lines end
    const x = d3.scaleLinear([low - .5, high + .5], [left, full]), y = d3.scaleLinear([0, most], [tall, 34]), flat = open.flatMap(v => [{ x: x(v - .5), v }, { x: x(v + .5), v }]), at = (d, when) => y(line[when][d.v - low]);
    Object.assign(other, { key: others, line, low, high, all, open, x, y });
    svg.select(".gone").attr("d", d3.area(d => d.x, d => at(d, "then"), d => Math.max(at(d, "then"), at(d, "now")))(flat)); svg.select(".won").attr("d", d3.area(d => d.x, d => at(d, "then"), d => Math.min(at(d, "then"), at(d, "now")))(flat));
    for (const when of ["then", "now"]) svg.select(`.curve-line.${when}`).attr("d", d3.line(d => d.x, d => at(d, when))(flat));
    svg.select(".floor").attr("x1", left).attr("x2", full).attr("y1", tall).attr("y2", tall);
    const marks = d3.ticks(0, most, 4);
    svg.select(".scale").selectAll("text").data([...marks.map(t => ({ t, y: y(t) + 5 })), { t: "places", y: y(marks.at(-1)) - 12 }]).join("text").attr("x", 0).attr("y", d => d.y).text(d => d.t);
    svg.select(".scale").selectAll("line").data(marks.filter(Boolean)).join("line").attr("class", "base").attr("x1", left - 9).attr("x2", left - 3).attr("y1", t => y(t)).attr("y2", t => y(t));
    const tight = side ? all.filter(v => left_(v) < state.days) : [], room = tight.length ? x(tight.at(-1) + .5) - x(tight[0] - .5) : 0;
    svg.select(".tight").attr("x", room ? x(tight[0] - .5) : 0).attr("width", room).attr("y", 34).attr("height", tall - 34);
    svg.select(".tight-says").attr("x", room ? x(tight[0] - .5) + room / 2 : 0).attr("y", 52).text(room > 150 ? `too short for ${state.days} days` : "");
    svg.select(".listen").attr("x", left).attr("width", full - left).attr("y", 0).attr("height", tall + foot);
    const can = open.filter(v => !side || v !== LEAP), fewer = can.filter(v => line.now[v - low] < line.then[v - low]).length, more = can.filter(v => line.now[v - low] > line.then[v - low]).length, part = n => `With ${n === can.length ? "every choice" : 2 * n > can.length ? "most choices" : "some choices"}`, one = { cm: "another snow depth", days: "another number of days", from: "another first day", to: "another last day", of10: "another number of good winters" }[key];
    other.says = `How many places pass with ${one}, if the rest of your rule stays the same. ${!can.length ? `None leaves ${state.days} days.` : !fewer && !more ? `With every choice, as many places pass ${today()} as in ${years("then")}.` : !fewer ? `${part(more)}, more places pass ${today()} than in ${years("then")}, and never fewer.` : `${part(fewer)}, fewer places pass ${today()} than in ${years("then")}${more ? ", with some it is more" : fewer < can.length ? ", and never more" : ""}.`} Drag in the chart to choose.`;
  }
  if ($("#whatif-says").textContent !== other.says) $("#whatif-says").textContent = other.says;
  const { line, low, high, open: all, x, y } = other, v = value(key), was = R.then, is = R.now, cx = x(v), text = (a.brief || a.say)(v);
  svg.select(".limit").attr("x1", cx).attr("x2", cx).attr("y1", Math.min(y(was), y(is))).attr("y2", tall);
  const l = width(text, "s1", 800) + 14, box = Math.max(12 + l / 2, Math.min(full - 12 - l / 2, cx)), handle = svg.select(".handle");
  tag(handle, text, box, tall + 16, "middle"); handle.select(".tag-arrow").attr("d", `M${box - l / 2 - 4},${tall + 10}v12l-7,-6zM${box + l / 2 + 4},${tall + 10}v12l7,-6z`);
  svg.select(".ticks").selectAll("text").data(a.ticks.filter(t => t >= low && t <= high && Math.abs(x(t) - box) > l / 2 + (key === "of10" ? 12 : 38))).join("text").attr("x", t => x(t)).attr("text-anchor", t => key !== "of10" && t === low ? "start" : x(t) > full - 20 ? "end" : "middle").attr("y", tall + 21).text(t => a.tick(t));
  // the old number stands above the lines, the new one below them, on the side where there is room. No room below: both stand above
  const words = { then: `${was} in ${years("then")}`, now: `${is} in ${years("now")}` }, find = when => d3.least([1, -1].map(side => {
    const long = width(words[when], "s3", 900) + 20, near = all.filter(u => side > 0 ? x(u) >= cx - 1 && x(u) <= cx + long : x(u) <= cx + 1 && x(u) >= cx - long), out = side > 0 ? cx + long > full : cx - long < left;
    const at = when === "then" ? y(d3.max(near, u => Math.max(line.then[u - low], line.now[u - low])) ?? was) - 13 : y(d3.min(near, u => Math.min(line.then[u - low], line.now[u - low])) ?? is) + 27;
    return { side, at, bad: (out ? 1e4 : 0) + (when === "now" && at > tall - 5 ? 1e3 : 0) + Math.abs(at - y(when === "then" ? was : is)) };
  }), d => d.bad), put = (when, side, at) => svg.select(`.big.${when}`).attr("x", cx + side * 13).attr("text-anchor", side > 0 ? "start" : "end").attr("y", at).text(words[when]), up = find("then"), down = find("now");
  if (down.bad < 1e3) { put("then", up.side, up.at); put("now", down.side, down.at); } else { put("then", up.side, up.at - 24); put("now", up.side, up.at); }
  svg.select(".end.then").attr("cx", cx).attr("cy", y(was)); svg.select(".end.now").attr("cx", cx).attr("cy", y(is));
}

/* The field: every point is a rule made of a depth and a number of days */
const ONE = () => [["pale", "neither then nor now"], ["snow", "snow-safe then and now"], ["lost", `only in ${years("then")}`], ["more-1", recent() ? "only now" : `only in ${years("now")}`]];
const ALL = [["page", "no place passes"], ["usual", "as many as then"], ["fewer-1", "1 to 5 fewer"], ["fewer-2", "6 to 10 fewer"], ["fewer-3", "11 to 15 fewer"], ["fewer-4", "at least 16 fewer"], ["more-2", "more than then"]];
function drawField(R, now = false) {
  const one = state.place !== null && state.field === "one", key = [one ? state.place : "", state.from, state.to, state.of10, ages(), state.low, state.high].join();
  for (const b of $$("[data-field]")) { b.setAttribute("aria-pressed", (b.dataset.field === "one") === one); if (b.dataset.field === "one" && state.place !== null) b.textContent = PLACES[state.place].name; }
  clearTimeout(drawField.later);
  if (state.busy && !now && drawField.key && drawField.key !== key) { drawField.later = setTimeout(() => { if (state.tab === "both") drawField(map.last, true); }, 120); return; }          // all places and all rules take longest: wait until the slider rests for a moment
  const F = field(one ? state.place : null, R), w = size.chart, h = size.slim ? 300 : 430, m = { l: size.slim ? 50 : 58, t: 2, b: 30 }, canvas = $("#field canvas"), svg = d3.select("#field svg").attr("height", h + m.b), kinds = F.one ? ONE() : ALL, theme_ = document.documentElement.dataset.theme;
  const x = d3.scaleLinear([.5, F.n + .5], [m.l, w]), y = d3.scaleLinear([.5, TOP_CM + .5], [h, m.t]);
  Object.assign(drawField, { x, y, key });
  if (canvas.key !== F.key + theme_) {
    canvas.key = F.key + theme_; canvas.width = F.n; canvas.height = TOP_CM;
    const shades = kinds.map(([c]) => d3.rgb(colour(c))), c = canvas.getContext("2d"), img = c.createImageData(F.n, TOP_CM);
    F.cells.forEach((v, i) => img.data.set([shades[v].r, shades[v].g, shades[v].b, 255], 4 * i));
    c.putImageData(img, 0, 0);
  }
  Object.assign(canvas.style, { left: `${m.l}px`, top: `${m.t}px`, width: `${w - m.l}px`, height: `${h - m.t}px` });
  if (!svg.select(".paper").node()) {
    const at = e => { const [a, b] = d3.pointer(e, svg.node()); return { days: Math.round(drawField.x.invert(a)), cm: Math.round(drawField.y.invert(b)) }; }, end = () => set({});
    svg.append("rect").attr("class", "paper"); svg.append("g").attr("class", "regions"); svg.append("path").attr("class", "limit cross").attr("fill", "none"); svg.append("g").attr("class", "ticks");
    svg.append("g").attr("class", "expert-mark").style("pointer-events", "none").call(g => { g.append("path").attr("class", "expert-cross").attr("d", "M-6,-6L6,6M-6,6L6,-6"); g.append("text").attr("class", "strong").attr("y", -11).attr("text-anchor", "middle").text("experts"); });
    for (const k of ["days", "cm"]) svg.append("g").attr("class", `mark ${k}`).call(g => { g.append("rect").attr("class", "tag"); g.append("text").attr("class", "in-tag"); });
    const point = svg.append("g").attr("class", "point").attr("tabindex", 0).attr("role", "slider").attr("aria-label", "Your rule. Arrow keys: left and right change the days, up and down the depth");
    point.append("circle").attr("class", "hit").attr("r", 24); point.append("circle").attr("class", "aim").attr("r", 9);
    slide(svg.select(".paper").node(), e => set(at(e), true), end);
    point.call(d3.drag().container(svg.node()).subject(() => ({ x: drawField.x(days()), y: drawField.y(state.cm) })).on("drag", e => set({ days: Math.round(drawField.x.invert(e.x)), cm: Math.round(drawField.y.invert(e.y)) }, true)).on("end", end))
      .on("keydown", e => { const go = { ArrowLeft: { days: days() - 1 }, ArrowRight: { days: days() + 1 }, ArrowUp: { cm: state.cm + 1 }, ArrowDown: { cm: state.cm - 1 } }[e.key]; if (go) { e.preventDefault(); set(go); } });
  }
  const cx = x(days()), cy = y(state.cm), far = Math.abs(days() - EXPERTS.days) > 5 || Math.abs(state.cm - EXPERTS.cm) > 5;
  svg.select(".paper").attr("x", m.l).attr("y", m.t).attr("width", w - m.l).attr("height", h - m.t);
  svg.select(".cross").attr("d", `M${m.l},${cy}H${cx}V${h}`);
  svg.select(".point").attr("transform", `translate(${cx}, ${cy})`).attr("aria-valuetext", `${state.cm} cm on ${days()} days`).attr("aria-valuenow", days()).attr("aria-valuemin", 1).attr("aria-valuemax", F.n);
  tag(svg.select(".mark.cm"), `${state.cm} cm`, 0, cy); const text = PARAMS.days.say(days()), l = width(text, "s1", 800) + 14; tag(svg.select(".mark.days"), text, Math.min(w - l / 2, cx), h + 15, "middle");
  svg.select(".ticks").selectAll("text").data([...[30, 60, 90, 120].filter(t => Math.abs(y(t) - cy) > 24).map(t => ({ t: `${t} cm`, x: m.l - 8, y: y(t) + (t === 120 ? 12 : 5), a: "end" })), ...[30, 60, 90, 120, 150, 180].filter(t => t <= F.n && Math.abs(x(t) - cx) > l / 2 + 26 && x(t) < w - 20).map(t => ({ t: `${t} days`, x: x(t), y: h + 20, a: "middle" }))]).join("text").attr("x", d => d.x).attr("y", d => d.y).attr("text-anchor", d => d.a).text(d => d.t);
  const on = v => { const [bg, ink, page] = [kinds[v][0], "ink", "page"].map(c => d3.lab(colour(c)).l); return Math.abs(bg - ink) >= Math.abs(bg - page) ? "ink" : "page"; };
  if (F.n >= EXPERTS.days && far) { const v = F.cells[(TOP_CM - EXPERTS.cm) * F.n + EXPERTS.days - 1]; svg.select(".expert-mark").style("display", null).attr("transform", `translate(${x(EXPERTS.days)}, ${y(EXPERTS.cm)})`).call(g => { g.select("path").style("stroke", `var(--${on(v)})`); g.select("text").style("fill", `var(--${on(v)})`).style("stroke", `var(--${kinds[v][0]})`); }); } else svg.select(".expert-mark").style("display", "none");
  const spot = [canvas.key, w, h].join();
  if (state.busy ? drawField.spot !== spot : drawField.spot !== spot + days() + "," + state.cm) {                                   // the names move out of the way of the point once it rests
    drawField.spot = state.busy ? spot : spot + days() + "," + state.cm;
    const { put, left } = regions(F, kinds, w - m.l, h - m.t, cx - m.l, cy - m.t);
    svg.select(".regions").selectAll("text").data(put).join("text").attr("class", "region").attr("x", d => m.l + d.x).attr("y", d => m.t + d.y + 6).attr("text-anchor", "middle").style("fill", d => `var(--${on(d.k)})`).text(d => kinds[d.k][1]);
    $("#field-key").innerHTML = left.map(k => `<span><i style="background:var(--${kinds[k][0]});${kinds[k][0] === "page" ? "box-shadow:inset 0 0 0 1px var(--context)" : ""}"></i>${kinds[k][1]}</span>`).join("");
  }
  const part = n => n && n / F.cells.length < .005 ? "under 1%" : n < F.cells.length && n / F.cells.length >= .995 ? "over 99%" : d3.format(".0%")(n / F.cells.length), sum = d3.rollup(F.cells, v => v.length, v => v), n = (...k) => part(d3.sum(k, i => sum.get(i) || 0)), rules = d3.format(",")(F.cells.length);
  $("#whatif-says").textContent = F.short ? `${PLACES[state.place].name} was not measured well enough between these dates.` : F.one ? `Every point is a rule. ${PLACES[state.place].name} passed ${n(1, 2)} of these ${rules} rules in ${years("then")}, and ${n(1, 3)} ${recent() ? "now" : `in ${years("now")}`}. Drag the point to choose one.${PLACES[state.place].extra ? ` Careful: its snow record has been doubtful since ${PLACES[state.place].extra[1]}, so today it may pass fewer rules.` : PLACES[state.place].note ? " Careful: this record has a break." : ""}`
    : `Every point is a rule. ${!F.share.fewer && !F.share.more ? `With each of these ${rules} rules, as many places pass ${today()} as in ${years("then")}` : `With ${F.share.fewer ? part(F.share.fewer) : "none"} of these ${rules} rules, fewer places pass ${today()} than in ${years("then")}${F.share.more ? `. With ${part(F.share.more)} it is more, and then at most ${some(F.share.most)} pass` : ", and never more"}`}. Drag the point to choose one.`;
}
/* A name stands inside its colour, where a box around the word fits with most room. Areas too small for their name go into the key below */
function regions(F, kinds, wide, high, px, py) {
  const n = F.n, cw = wide / n, ch = high / TOP_CM, put = [], left = [];
  if (F.short) return { put, left };
  kinds.forEach(([, text], k) => {
    const sum = new Int32Array((n + 1) * (TOP_CM + 1));
    let any = 0;
    for (let r = 0; r < TOP_CM; r++) for (let d = 0; d < n; d++) { const yes = F.cells[r * n + d] === k; any += yes; sum[(r + 1) * (n + 1) + d + 1] = yes + sum[r * (n + 1) + d + 1] + sum[(r + 1) * (n + 1) + d] - sum[r * (n + 1) + d]; }
    if (!any) return;
    const w = Math.ceil((width(text, "s2", 800) + 14) / cw);
    for (const grow of [7, 5, 4, 3, 2.4, 1.8, 1.4, 1.1]) {
      const h = Math.ceil(19 * grow / ch), fits = [];
      for (let r = 0; r + h <= TOP_CM; r += 2) for (let d = 0; d + w <= n; d += 2) {
        const x = (d + w / 2) * cw, y = (r + h / 2) * ch;
        if (sum[(r + h) * (n + 1) + d + w] - sum[r * (n + 1) + d + w] - sum[(r + h) * (n + 1) + d] + sum[r * (n + 1) + d] >= w * h * .99 && !(Math.abs(x - px) < w * cw / 2 + 24 && Math.abs(y - py) < 34) && !(x - w * cw / 2 < px && Math.abs(y - py) < 14)) fits.push({ x, y, k });
      }
      if (fits.length) { const mx = d3.mean(fits, d => d.x), my = d3.mean(fits, d => d.y); put.push(d3.least(fits, d => Math.hypot(d.x - mx, d.y - my))); return; }
    }
    left.push(k);
  });
  return { put, left };
}

/* ---- one step back, one step forward, and a link to exactly this view */
const log = { past: [], next: [], at: null }, STEPS = () => [...Object.keys(EXPERTS), ...Object.keys(WHOLE), "sort", "show"];
const PART = { sort: () => `List by ${state.sort === "status" ? "snow-safe" : state.sort}`, show: () => state.show === "days" ? "Days of snow" : "Good winters", ...Object.fromEntries(["then0", "then1", "now0", "now1"].map(k => [k, () => years(k.slice(0, -1))])), ...Object.fromEntries(["low", "high"].map(k => [k, () => state.low === WHOLE.low && state.high === WHOLE.high ? "All altitudes" : `${metres(state.low)}–${metres(state.high)} m`])) };
function rest() {
  const now = JSON.stringify(STEPS().map(k => state[k]));
  if (log.at !== now) { if (log.at !== null) { log.past.push(log.at); log.next = []; if (log.past.length > 200) log.past.shift(); } log.at = now; }
  for (const [k, steps] of [["undo", log.past], ["redo", log.next]]) for (const b of $$(`[data-${k}]`)) b.setAttribute("aria-disabled", !steps.length);
  clearTimeout(rest.later); rest.later = setTimeout(address, 250);           // browsers allow only so many changes of the address in a short time
}
function travel(from, to) {
  if (!from.length || state.busy) return;                                    // not in the middle of a drag
  const before = JSON.parse(log.at);
  to.push(log.at); log.at = from.pop();
  const old = JSON.parse(log.at), patch = Object.fromEntries(STEPS().map((k, i) => [k, old[i]])), changed = STEPS().find(k => patch[k] !== state[k]) ?? "sort";
  set({ ...patch, ...(changed in EXPERTS ? { active: changed } : {}) }, false, true);          // the yellow box goes to the number that changes back
  const many = before.filter((v, i) => v !== old[i]).length > 2;          // a whole reset came back
  undone(many ? "Your numbers are back" : `${changed in EXPERTS ? `${PARAMS[changed].name}: ${(PARAMS[changed].brief || PARAMS[changed].say)(value(changed))}` : PART[changed]()} again`);
}
function undone(text) { $("#undone").textContent = text; clearTimeout(undone.later); if (text) undone.later = setTimeout(undone, 3500, ""); }          // beside the arrows, for a moment: what came back
const monthDay = d3.utcFormat("%m-%d");
function pack() {                                                           // only what differs from the start
  const q = [], put = (k, v, usual) => { if (v !== usual) q.push(`${k}=${v}`); };
  put("depth", state.cm, EXPERTS.cm); put("days", state.days, EXPERTS.days);          // the number the reader asked for, also if fewer days fit
  for (const k of ["from", "to"]) put(k, monthDay(date(state[k])), monthDay(date(EXPERTS[k]))); put("winters", state.of10, EXPERTS.of10);
  for (const k of ["then", "now"]) put(k, `${state[`${k}0`]}-${state[`${k}1`]}`, T[k].join("-"));
  put("altitude", `${state.low}-${state.high}`, `${WHOLE.low}-${WHOLE.high}`); put("sort", state.sort, "status"); put("bars", state.show, "good");
  if ((map.chosen || state.open) && state.place !== null) { put("place", PLACES[state.place].code); if (state.open) { put("open", state.winter); put("as", state.view, "daily"); } }
  if (state.tab !== state.active || state.tab === "both") put("chart", state.tab); else put("chart", { cm: "depth", of10: "winters" }[state.tab] ?? state.tab, "depth");
  if ((map.chosen || state.open) && state.place !== null) put("rules", state.field, "all");
  return q.length ? `#${q.join("&")}` : "";
}
function unpack(hash) {                                                     // a link can be damaged or invented: what makes no sense is left out
  const q = new URLSearchParams(hash.replace(/^#/, "")), whole = (k, low, high) => /^\d{1,4}$/.test(q.get(k) ?? "") && +q.get(k) >= low && +q.get(k) <= high ? +q.get(k) : null, pair = k => /^\d{3,4}-\d{3,4}$/.test(q.get(k) ?? "") ? q.get(k).split("-").map(Number) : null, word = (k, ...list) => list.includes(q.get(k)) ? q.get(k) : list[0];
  const patch = { ...EXPERTS, ...WHOLE, place: PLACES.findIndex(d => d.code === "DAV"), open: false, winter: T.winters[1], active: "cm", view: word("as", "daily", "trend"), sort: word("sort", "status", "altitude", "change", "name"), show: word("bars", "good", "days"), field: word("rules", "all", "one") };
  patch.cm = whole("depth", 1, TOP_CM) ?? patch.cm; patch.of10 = whole("winters", 1, 10) ?? patch.of10;
  const day = k => { const text = q.get(k) ?? ""; if (!/^(11|12|01|02|03|04)-\d\d$/.test(text)) return patch[k]; const s = slotOf(text); return s >= 0 && s < S && s !== LEAP && monthDay(date(s)) === text ? s : patch[k]; }, [a, b] = [day("from"), day("to")];
  if (b - a >= SHORTEST) { patch.from = a; patch.to = b; }
  patch.days = whole("days", 1, S - 1) ?? patch.days;
  const [then, now, high] = [pair("then") ?? T.then, pair("now") ?? T.now, pair("altitude")];
  if (then[0] >= T.winters[0] && then[1] - then[0] >= LEAST - 1 && now[0] > then[1] && now[1] - now[0] >= LEAST - 1 && now[1] <= T.winters[1]) Object.assign(patch, { then0: then[0], then1: then[1], now0: now[0], now1: now[1] });
  if (high && high.every(v => v % STEP === 0) && high[0] >= WHOLE.low && high[1] <= WHOLE.high && high[1] > high[0]) Object.assign(patch, { low: high[0], high: high[1] });
  const place = PLACES.findIndex(d => d.code === q.get("place")), chosen = place >= 0 && PLACES[place].altitude >= patch.low && PLACES[place].altitude < patch.high;
  if (!chosen) patch.field = "all"; if (PLACES[patch.place].altitude < patch.low || PLACES[patch.place].altitude >= patch.high) patch.place = null;
  if (chosen) { patch.place = place; const winter = whole("open", ...T.winters); if (winter) { patch.open = true; patch.winter = winter; } }
  patch.tab = { depth: "cm", winters: "of10" }[word("chart", "depth", "days", "from", "to", "winters", "both", "years")] ?? q.get("chart"); if (patch.tab in PARAMS) patch.active = patch.tab;
  return { patch, chosen };
}
function address() {
  clearTimeout(rest.later);
  try { const hash = pack(); if (hash !== location.hash) history.replaceState(null, "", hash || location.pathname + location.search); } catch { /* too many changes in a short time: the next one brings the address up to date */ }
}
function kept_(text) { $("#kept").textContent = text; clearTimeout(kept_.later); kept_.later = setTimeout(() => { $("#kept").textContent = ""; }, 6000); }
async function copy() {
  address();
  try { await navigator.clipboard.writeText(location.href); kept_("Copied. It opens the page with your rule and your choices."); } catch { kept_(location.href); clearTimeout(kept_.later); }          // some browsers do not allow it: then the link stands there to be copied
}

/* ---- the table and the picture of this view, made in the browser */
const slug = () => ["snow-safe", `${state.cm}cm`, `${days()}days`, ...[state.from, state.to].map(s => short(date(s)).replace(" ", "")), `${state.of10}of10`].join("-").toLowerCase();
const inWords = () => `at least ${state.cm} cm of snow on at least ${PARAMS.days.say(days())} between ${long(date(state.from))} and ${long(date(state.to))}, in ${state.of10} of 10 winters`;
function save(blob, name) { const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); kept_(`Saved as ${name}`); }
function saveTable() {
  const R = map.last, text = v => typeof v === "number" ? v : `"${String(v).replace(/"/g, '""')}"`, [then, now] = ["then", "now"].map(k => `${state[`${k}0`]}_${state[`${k}1`]}`), is = { safe: "in both periods", lost: "only in the first period", new: "only in the second period", never: "in neither period", short: "not measured well enough" };
  const head = ["place", "canton", "altitude_m", "snow_safe", `good_winters_${then}`, `measured_winters_${then}`, `good_winters_${now}`, `measured_winters_${now}`, ...d3.range(W).map(w => `days_${T.winters[0] + w}`), "rule", "source"];
  const rows = d3.range(P).filter(p => !R.places[p].out).map(p => { const r = R.places[p], d = PLACES[p]; return [d.name, d.canton, d.altitude, is[r.state], r.then.good, r.then.all, r.now.good, r.now.all, ...d3.range(W).map(w => R.counts[p * W + w] ? R.deep[p * W + w] : null), inWords(), "MeteoSwiss (CC BY), own calculation"]; });
  save(new Blob(["\ufeff" + [head, ...rows].map(r => r.map(v => v === null ? "" : text(v)).join(",")).join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }), `${slug()}.csv`);
}
function savePicture() {
  const R = map.last, w = 1200, h = 750, c = document.createElement("canvas"), g = c.getContext("2d"), font = (px, weight = 900) => { g.font = `${weight} ${px}px ${weight === 900 ? "'Sofia Sans Extra Condensed'" : "'Sofia Sans Condensed'"}`; }, say = (text, x, y, px, weight, tone = "ink", anchor = "left") => { font(px, weight); g.fillStyle = colour(tone); g.textAlign = anchor; g.fillText(text, x, y); return g.measureText(text).width; };
  c.width = 2 * w; c.height = 2 * h; g.scale(2, 2); g.fillStyle = colour("page"); g.fillRect(0, 0, w, h);
  say("Where is winter still safe?", 32, 68, 54);
  // the ticket: the sentence with its boxes, the two numbers
  const [x, y, wide, high] = [33.5, 97.5, 360, 604];
  g.strokeStyle = colour("ink"); g.lineWidth = 3; g.strokeRect(x, y, wide, high);
  const box = k => ({ box: (PARAMS[k].brief || PARAMS[k].say)(value(k)) }), words = [..."A winter is good with at least".split(" "), box("cm"), ..."of snow on at least".split(" "), box("days"), "between", box("from"), "and", { ...box("to"), dot: "." }, ..."A place is snow-safe if".split(" "), box("of10"), ..."winters are good.".split(" ")];
  say(WHOSE(), x + 22, y + 50, 42);
  let a = x + 22, b = y + 86;
  font(28);
  for (const word of words) { const text = word.box ?? word, l = g.measureText(text).width + (word.box ? 16 : 0); if (a + l > x + wide - 16 || word === "A" && a > x + 22) { a = x + 22; b += 36; } if (word.box) { g.fillStyle = colour("ink"); g.fillRect(a, b - 25, l, 32); } g.fillStyle = colour(word.box ? "page" : "ink"); g.textAlign = "left"; g.fillText(text, a + (word.box ? 8 : 0), b); if (word.dot) { g.fillStyle = colour("ink"); g.fillText(word.dot, a + l + 1, b); a += 7; } a += l + 5.5; }
  const mid = y + 316; g.fillStyle = colour("ink"); for (let d = x + 18; d < x + wide - 10; d += 12) { g.beginPath(); g.arc(d, mid, 2.2, 0, 7); g.fill(); }
  say($("[data-of]").textContent, x + 22, mid + 40, 23);
  [["then", R.then, x + 22, "context"], ["now", R.now, x + 186, "ink"]].forEach(([k, n, at, tone]) => { say(years(k), at, mid + 68, 17, 800); const l = say(String(n), at - 2, mid + 172, 122, 900, tone); if (k === "then" && R.now < R.then) { g.save(); g.translate(at + l / 2 - 2, mid + 130); g.rotate(-.29); g.fillStyle = colour("lost"); g.fillRect(-l * .58, -6, l * 1.16, 12); g.restore(); } });
  say($("#change").textContent, x + 22, mid + 206, 23);
  let line = "", down = mid + 226; font(15, 400); for (const word of [$("#who").textContent, $("#fits").textContent].join(" ").split(/ +/)) { font(15, 400); if (g.measureText(`${line} ${word}`).width > wide - 40) { say(line.trim(), x + 22, down, 15, 400); down += 18; line = ""; } line += ` ${word}`; } say(line.trim(), x + 22, down, 15, 400);
  // the map: laid out for the width of the picture, so a phone saves the same picture as a computer
  const mine = size, room = w - 430 - 32, k = room / 1000, lay = s => { size = s; buildMap(); map.key = map.line = null; drawMap(R); };
  lay({ ...mine, slim: false, map: room });
  const tone = p => ({ safe: "snow", new: "snow", lost: "lost" })[R.places[p].state] ?? "quiet";
  font(23); const names = $$("#map-title button"), px = Math.min(23, 23 * (room - 43 * names.length) / d3.sum(names, b => g.measureText(b.textContent).width));          // small enough for one line
  let at = 430; for (const b of names) { const color = b.classList.contains("lost") ? "lost" : b.classList.contains("safe") || b.classList.contains("new") ? "snow" : "quiet"; g.fillStyle = colour(color === "quiet" ? "context" : color); g.beginPath(); g.arc(at + 7, 114, 7, 0, 7); g.fill(); if (b.classList.contains("short") || b.classList.contains("new")) { g.fillStyle = colour("page"); g.beginPath(); g.arc(at + 7, 114, b.classList.contains("new") ? 3.5 : 5, 0, 7); g.fill(); } at += 21 + say(b.textContent, at + 21, 121, px, 900, color) + 22; }
  g.save(); g.translate(430, 150); g.save(); g.scale(k, k); g.fillStyle = colour("pale"); g.strokeStyle = colour("page"); g.lineWidth = 1.2; for (const d of T.map.cantons) { const o = new Path2D(d); g.fill(o); g.stroke(o); } g.fillStyle = colour("page"); g.fill(new Path2D(T.map.lakes)); g.restore();
  for (const d of map.boxes) if (d.line) { g.strokeStyle = colour(tone(d.p)); g.lineWidth = 1.5; g.beginPath(); g.moveTo(map.at[d.p][0], map.at[d.p][1]); g.lineTo(d.line[0], d.line[1]); g.stroke(); }
  for (const p of d3.range(P).sort((a, b) => +(tone(a) !== "quiet") - +(tone(b) !== "quiet"))) { const s = R.places[p].state, big = tone(p) !== "quiet" && !R.places[p].out; g.globalAlpha = R.places[p].out ? .28 : 1; g.beginPath(); g.arc(map.at[p][0], map.at[p][1], (big ? s === "new" ? map.big - 2 : map.big - 1 : map.tiny - 1), 0, 7); g.fillStyle = colour(s === "new" || s === "short" ? "page" : s === "never" ? "context" : tone(p)); g.fill(); if (s === "new" || s === "short") { g.strokeStyle = colour(s === "new" ? "snow" : "context"); g.lineWidth = s === "new" ? 4 : 2; g.stroke(); } g.globalAlpha = 1; }
  for (const d of map.boxes) { font(d.small ? 14 : 17, d.small ? 400 : 800); g.textAlign = "left"; g.lineJoin = "round"; g.strokeStyle = colour("pale"); g.lineWidth = 4; const text = d.small ? town(d.p) : PLACES[d.p].name; g.strokeText(text, d.x, d.y); g.fillStyle = colour(R.places[d.p].out ? "quiet" : tone(d.p)); g.fillText(text, d.x, d.y); }
  g.restore(); lay(mine);
  say("Natural snow at 59 places where it is measured, not on ski slopes. MeteoSwiss (CC BY), own calculation. Map: © BFS, swisstopo", 32, h - 22, 14, 400, "quiet");
  if (location.protocol === "https:") say(location.host + location.pathname.replace(/\/$/, ""), w - 32, h - 22, 14, 800, "ink", "right");
  c.toBlob(b => save(b, `${slug()}.png`), "image/png");
}

/* ---- everything together */
const LETTERS = {};
function width(text, letters, weight) {                                       // how wide a word gets, without asking the page
  const c = width.c ??= document.createElement("canvas").getContext("2d");
  c.font = `${weight} ${LETTERS[letters]} ${weight === 900 ? "'Sofia Sans Extra Condensed'" : "'Sofia Sans Condensed'"}`;
  return c.measureText(text).width;
}

function draw() {
  const start = performance.now(), R = judge();
  drawRule(R); drawAnswer(R); drawMap(R); drawWall(R); drawPlace(R); drawOther(R);
  document.body.dataset.ms = (performance.now() - start).toFixed(1);
}

function build() {                                                          // widths are measured once: asking again after every change would cost most of the time
  const end = document.activeElement?.dataset.end;
  const css = getComputedStyle(document.documentElement);
  for (const s of ["s1", "s2", "s3", "s4"]) LETTERS[s] = css.getPropertyValue(`--${s}`).trim();
  const slim = innerWidth < 720, full = wide("#groups"), names = slim ? 0 : Math.ceil(d3.max(PLACES, d => width(d.name + (d.note ? "*" : ""), "s2", 800) + width(`${d3.format(",")(d.altitude)} m`, "s1", 400))) + 20, side = slim ? 0 : 50, bars = full - names - 2 * side, gap = slim ? 5 : 10, step = (bars - 2 * gap) / W;
  for (const [key, longest] of [["cm", [TOP_CM]], ["days", [100]], ["from", [29, 60, 91, 119, 151]], ["to", [29, 60, 91, 119, 151]], ["of10", [10]]]) $(`#rule [data-k=${key}]`).style.minWidth = `${Math.ceil(d3.max(longest, v => width((PARAMS[key].brief || PARAMS[key].say)(v), "s4", 900))) + 18}px`;          // room for the longest number: the lines of the sentence never break anew while somebody drags
  document.documentElement.style.setProperty("--names", `${names}px`); document.documentElement.style.setProperty("--bars", `${bars}px`);
  size = { slim, full, bars, step, gap, bar: step - (slim ? 1.2 : 2), at: w => w * step + (w > PERIOD.then.at(-1) ? gap : 0) + (w >= PERIOD.now[0] ? gap : 0), map: wide("#map"), chart: full, track: wide("#ticket .track"), barTrack: document.documentElement.clientWidth - 2 * parseFloat(css.getPropertyValue("--edge")) - 116, curve: full < 700 ? full : (full - 44) * 1.42 / 2.42 };
  buildMap(); buildWall();
  map.line = map.key = other.key = drawField.spot = drawField.key = null;
  draw(); stick();
  if (end) $(`[data-end=${end}]`)?.focus({ preventScroll: true });             // the ends of the lines are new
  if (state.busy) set({});
}
function stick() {                                                          // a ticket taller than the window still shows its answer
  const t = $("#ticket");
  t.style.top = getComputedStyle(t).position === "sticky" ? `${Math.min(24, innerHeight - t.offsetHeight - 16)}px` : "";
}

function listen() {
  addEventListener("pointerdown", e => { held = hold(e.target.closest ? e.target : null); document.body.classList.remove("keys-used"); }, true);
  addEventListener("keydown", () => { held = hold(document.activeElement); document.body.classList.add("keys-used"); }, true);
  const bar = $("#bar");
  for (const b of $$("[data-k]")) b.onclick = () => {
    set({ active: b.dataset.k }); if (!b.closest("#rule")) return;
    later(() => { const low = $("#ticket .tuner").getBoundingClientRect().bottom + 8 + Math.max(bar.offsetHeight, innerWidth < 1060 ? 68 : 0) - innerHeight; if (low > 0) scrollBy({ top: low, behavior: calm.matches ? "auto" : "smooth" }); });          // on a phone, its slider may still lie below the window, or where the small bar will come (68 px). later: its words may need one more line than those before
  };
  for (const t of $$("[data-tuner]")) {
    const r = $("input", t);
    let finger = null;                                                       // a finger that lands on the slider may only want to scroll: wait until it moves sideways or lifts
    r.onpointerdown = e => { finger = e.pointerType === "mouse" ? null : { x: e.clientX, to: null }; };
    r.onpointermove = e => { if (finger && Math.abs(e.clientX - finger.x) > 7) finger = null; };
    r.onpointercancel = () => { finger = null; r.value = value(state.active); set({}); };
    r.onpointerup = () => { const to = finger?.to ?? null; finger = null; set(to === null ? {} : { [state.active]: to }); };          // also when the slider is back where it started: then the browser reports no change
    r.oninput = () => { if (finger) { finger.to = +r.value; r.value = value(state.active); } else set({ [state.active]: +r.value }, true); };
    r.onchange = () => { if (!finger) set({}); };
    for (const b of $$("[data-step]", t)) b.onclick = () => set({ [state.active]: value(state.active) + +b.dataset.step });
  }
  for (const b of $$("[data-reset]")) b.onclick = () => { set({ ...EXPERTS, ...WHOLE }); $("#rule [data-k]").focus({ preventScroll: true }); };
  for (const b of $$("[data-sort]")) b.onclick = () => set({ sort: b.dataset.sort });
  for (const b of $$("[data-show]")) b.onclick = () => set({ show: b.dataset.show });
  for (const b of $$("[data-view]")) b.onclick = () => set({ view: b.dataset.view });
  for (const b of $$("[data-tab]")) b.onclick = () => set({ tab: b.dataset.tab, ...(b.dataset.tab in PARAMS ? { active: b.dataset.tab } : {}) });
  for (const b of $$("[data-field]")) b.onclick = () => set({ field: b.dataset.field });
  $("#more").onclick = () => set({ all: !state.all });
  $("#shut").onclick = shut; $("#before").onclick = () => set({ winter: state.winter - 1 }); $("#after").onclick = () => set({ winter: state.winter + 1 });
  $("#wall-says").onclick = e => { if (e.target.id !== "fair") return; set({ tab: "years" }); later(() => goTo($(".whatif"), 20)); };
  $("#every-rule").onclick = () => { set({ tab: "both", field: "one" }); later(() => goTo($(".whatif"), 20)); };
  $("#find").append(new Option("Find a place", ""), ...[...PLACES].sort((a, b) => a.name.localeCompare(b.name, "de")).map(d => new Option(d.name, d.code)));
  $("#find").onchange = e => { if (e.target.value) pick(PLACES.findIndex(d => d.code === e.target.value)); };
  $("#groups").onkeydown = e => {
    if (e.key === "Escape" && state.open) return shut();
    if (!e.target.matches(".row")) return;
    const rows = $$(".row", $("#groups")), go = { ArrowDown: 1, ArrowUp: -1 }[e.key], next = go && rows[rows.indexOf(e.target) + go];
    if (go) { e.preventDefault(); if (next) { next.focus(); if (state.open) { held = next; choose(PLACES.findIndex(d => d.code === next.dataset.code)); } } }
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && state.open) { e.preventDefault(); set({ winter: state.winter + (e.key === "ArrowLeft" ? -1 : 1) }); }
  };
  for (const b of $$("[data-undo]")) b.onclick = () => travel(log.past, log.next); for (const b of $$("[data-redo]")) b.onclick = () => travel(log.next, log.past);
  $("#experts").onclick = e => { if (e.detail < 2) goTo($("#experts-rule")); };          // not the second click of a double click on the way back: the two links take turns in one place
  addEventListener("keydown", e => { if (!(e.metaKey || e.ctrlKey) || e.altKey) return; const k = e.key.toLowerCase(); if (k === "z" || k === "y") { e.preventDefault(); k === "y" || e.shiftKey ? travel(log.next, log.past) : travel(log.past, log.next); } });
  $("#copy").onclick = copy; $("#save-table").onclick = saveTable; $("#save-picture").onclick = savePicture;
  addEventListener("popstate", e => { if (e.state?.jumped) { history.replaceState(null, ""); address(); } });
  addEventListener("hashchange", e => { if (e.newURL !== location.href) return; const view = unpack(new URL(e.newURL).hash); map.chosen = view.chosen; set(view.patch, false, true); });          // a link to another view, opened on this page
  const more = $("#bar-more"), unfold = open => { more.hidden = !open; $("#bar-open").setAttribute("aria-expanded", open); $("#bar-open").textContent = open ? "Done" : "Change the rule"; };
  $("#bar-open").onclick = () => unfold(more.hidden);
  new IntersectionObserver(seen => { bar.hidden = seen.at(-1).intersectionRatio > .9; }, { threshold: [0, .5, .92, 1] }).observe($("#ticket .pair"));          // the two numbers are always in sight: on the ticket, or in the small bar
  new IntersectionObserver(seen => { const e = seen.at(-1); bar.classList.toggle("at-rule", e.isIntersecting); if (e.isIntersecting) unfold(false); }, { rootMargin: "0px 0px -80px" }).observe($("#ticket .rule"));
  new IntersectionObserver(seen => $("#years").classList.toggle("away", seen.at(-1).isIntersecting), { rootMargin: "0px 0px -93%" }).observe(panel);          // an open place that reaches the top takes the whole heading of the list away, not half of it
  // one icon, three states. From default the first click always changes something: a bright page goes dark, a dark one bright
  const next = () => { const other = matchMedia("(prefers-color-scheme: dark)").matches ? ["light", "dark"] : ["dark", "light"], round = ["default", ...other]; return round[(round.indexOf(theme.choice) + 1) % 3]; };
  const mode = () => { const m = $("#mode"), text = theme.choice === "default" ? "default, as your device" : theme.choice; m.dataset.choice = theme.choice; $("b", m).textContent = theme.choice; m.setAttribute("aria-label", `Colours of the page: ${text}. Change to ${next()}`); };
  let hush;
  $("#mode").onclick = () => { theme.set(next()); mode(); $("#mode").classList.add("says"); clearTimeout(hush); hush = setTimeout(() => $("#mode").classList.remove("says"), 1800); };          // the word stands beside the icon for a moment, also on a phone
  theme.listen(() => { mode(); draw(); }); mode();
  for (const b of $$(".switch button")) b.dataset.text = b.textContent;          // holds the room of the bold word, so nothing moves when it is chosen
  let was = innerWidth, wait;
  addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(() => { if (innerWidth !== was) { was = innerWidth; build(); } else stick(); }, 120); });
}

(async () => {
  try {
    const get = async file => { const r = await fetch(file); if (!r.ok) throw new Error(`${file}: ${r.status}`); return r; };
    const [table, packed] = await Promise.all([get("data/places.json").then(r => r.json()), get("data/snow.bin.gz").then(r => r.arrayBuffer())]);
    const zipped = new Uint8Array(packed, 0, 2), bytes = zipped[0] === 0x1f && zipped[1] === 0x8b ? await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : packed;
    T = table; PLACES = T.places; P = PLACES.length; S = T.slots; W = T.winters[1] - T.winters[0] + 1; MISSING = T.missing; SNOW = new Uint16Array(bytes);
    if (SNOW.length !== P * W * S) throw new Error("the snow file does not fit the list of places");
    EXPERTS = { ...T.rule, from: slotOf(T.rule.from), to: slotOf(T.rule.to) };
    WHOLE = { then0: T.then[0], then1: T.then[1], now0: T.now[0], now1: T.now[1], low: STEP * Math.floor(d3.min(PLACES, d => d.altitude) / STEP), high: STEP * (1 + Math.floor(d3.max(PLACES, d => d.altitude) / STEP)) };
    const view = unpack(location.hash);
    state = { ...view.patch, all: false, busy: false, unfold: [] }; map.chosen = view.chosen; periods();
    panel = $("#place");
    await Promise.all(["400 17px 'Sofia Sans Condensed'", "600 17px 'Sofia Sans Condensed'", "800 17px 'Sofia Sans Condensed'", "900 30px 'Sofia Sans Extra Condensed'"].map(f => document.fonts.load(f))).catch(() => {});          // without the typeface the page still works
    listen(); build();
    rest();
    document.body.classList.add("ready");
    if (state.open) later(() => { const r = wall.cells[state.place].row; scrollTo({ top: scrollY + r.getBoundingClientRect().top - 110, behavior: "instant" }); });
  } catch (e) {
    $("#wait").textContent = "The snow could not be loaded. Please reload the page, or open it in a newer browser.";
    throw e;
  }
})();
