/* Light, dark or default. Runs before the page is drawn, so a dark screen never flashes white.
   Default follows the browser, also when it changes in the evening. The choice stays on this device and is sent nowhere. */
"use strict";

const theme = (() => {
  const night = matchMedia("(prefers-color-scheme: dark)"), KEY = "theme", CHOICES = ["light", "dark", "default"];
  const kept = () => { try { return localStorage.getItem(KEY); } catch { return null; } };      // some browsers forbid it: then the choice lasts until the page is closed
  let choice = CHOICES.includes(kept()) ? kept() : "default";
  const listeners = [];
  const show = () => {
    const now = choice === "default" ? night.matches ? "dark" : "light" : choice, root = document.documentElement, changed = root.dataset.theme !== now;
    root.dataset.theme = root.style.colorScheme = now;
    if (changed) for (const f of listeners) f(now);
  };
  show();
  night.addEventListener("change", show);
  addEventListener("storage", e => { if (e.key === KEY || e.key === null) { choice = CHOICES.includes(kept()) ? kept() : "default"; show(); for (const f of listeners) f(document.documentElement.dataset.theme); } });      // the same page in another tab
  return {
    get choice() { return choice; },
    set(next) {
      if (!CHOICES.includes(next)) return;
      choice = next;
      try { if (next === "default") localStorage.removeItem(KEY); else localStorage.setItem(KEY, next); } catch { /* see above */ }
      show();
    },
    listen(f) { listeners.push(f); },
  };
})();

/* If a file of the page does not arrive, the page says so instead of loading for ever */
addEventListener("error", () => { const wait = document.getElementById("wait"); if (wait && !document.body.classList.contains("ready")) wait.textContent = "The page could not be loaded. Please reload it, or open it in a newer browser."; }, true);
