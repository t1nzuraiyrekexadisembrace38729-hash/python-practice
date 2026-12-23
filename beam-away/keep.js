// Runs at the very start of every page on the sites where you chose "Keep it gone",
// so the things you beamed up never get a chance to show.
(async () => {
  // Your list takes a few milliseconds to load. Hold the page back until it's here.
  const curtain = document.createElement("style");
  curtain.textContent = "html{visibility:hidden!important}";
  document.documentElement.append(curtain);
  setTimeout(() => curtain.remove(), 300); // never for long, whatever happens
  try { await gone.keep(); } finally { curtain.remove(); }

  // Show how many things are gone on the toolbar button. Some sites add things late, so look again.
  let shown = 0;
  function count() {
    const number = gone.count();
    if (number !== shown) chrome.runtime.sendMessage({ ask: "count", number });
    shown = number;
  }
  const start = () => [0, 2000, 8000].forEach(wait => setTimeout(count, wait));
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", start);
  else start();
})();
