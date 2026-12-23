// Runs behind the scenes. It sends the saucer into the page when you click the
// toolbar button, and remembers which sites you want things kept gone on.

const everyPageOf = site => `*://${site}/*`;
const siteOf = sender => new URL(sender.url).hostname;

// ---------- The toolbar button ----------
chrome.action.onClicked.addListener(async ({ id: tabId }) => {
  const saucer = { target: { tabId }, files: ["gone.js", "find.js", "beam.js"], injectImmediately: true };
  // Chrome sometimes needs a moment after the click before it lets the extension onto the page.
  for (const wait of [0, 100, 300]) {
    await new Promise(done => setTimeout(done, wait));
    try { await chrome.scripting.executeScript(saucer); return; } catch { /* not yet, or not at all */ }
  }
  // Chrome keeps every extension off its own pages, like Settings and the Web Store.
  try {
    await badge(tabId, "no", "#ff7a5c");
    await chrome.action.setTitle({ tabId, title: "Chrome doesn't let extensions change this page" });
  } catch { /* the tab was closed */ }
});

async function badge(tabId, text, color) {
  await chrome.action.setBadgeBackgroundColor({ tabId, color });
  await chrome.action.setBadgeTextColor({ tabId, color: "#12352c" });
  await chrome.action.setBadgeText({ tabId, text });
}

// ---------- What the page can ask for ----------
const answers = {
  // How many things are gone from this page, shown on the toolbar button.
  count: (sender, { number }) => badge(sender.tab.id, number ? String(number) : "", "#8ff0d2"),

  isKept: sender => chrome.permissions.contains({ origins: [everyPageOf(siteOf(sender))] }),

  // To hide things as a site loads, Chrome first has to let the extension onto that site.
  // Chrome only shows that question right after a click, so nothing may be awaited before it.
  keep: sender => chrome.permissions.request({ origins: [everyPageOf(siteOf(sender))] }),

  letGo: sender => chrome.permissions.remove({ origins: [everyPageOf(siteOf(sender))] }),
};

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!sender.tab || !Object.hasOwn(answers, message.ask)) return;
  const answer = answers[message.ask](sender, message);
  (async () => {
    try { reply(await answer); } catch { reply(false); } // for example, the tab was closed
  })();
  return true; // the reply comes later
});

// ---------- Sites where things stay gone ----------
// They are exactly the sites Chrome has let the extension onto, so taking that access
// away in Chrome's own settings works too.
async function runOnKeptSites() {
  const { origins = [] } = await chrome.permissions.getAll();
  const [running] = await chrome.scripting.getRegisteredContentScripts({ ids: ["keep"] });
  const script = { id: "keep", matches: origins, js: ["gone.js", "keep.js"], runAt: "document_start" };
  if (origins.length) await chrome.scripting[running ? "updateContentScripts" : "registerContentScripts"]([script]);
  else if (running) await chrome.scripting.unregisterContentScripts({ ids: ["keep"] });
}
chrome.permissions.onAdded.addListener(runOnKeptSites);
chrome.permissions.onRemoved.addListener(runOnKeptSites);
chrome.runtime.onInstalled.addListener(runOnKeptSites);
