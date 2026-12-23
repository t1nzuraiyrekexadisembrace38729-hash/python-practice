// The list of what's gone from this page. keep.js uses it while a page loads, and
// beam.js, the saucer, uses it when you beam something up.
//
// Each rule stands for one pick:
//   find    a CSS selector that finds it
//   page    set when the thing has no name of its own and was found by its position.
//           The rule then counts on this one page, so it can't hide something else elsewhere.
//   locked  what a pop-up did to the page behind it, to be undone while it's gone
globalThis.gone ??= (() => {
  const key = `gone:${location.hostname}`;
  let rules = [];
  let kept = false; // true on sites where you chose "Keep it gone"

  const same = (a, b) => a.find === b.find && a.page === b.page;
  const without = (list, some) => list.filter(rule => !some.some(one => same(one, rule)));
  const here = () => rules.filter(rule => !rule.page || rule.page === location.pathname);

  // ---------- Hiding ----------
  // Hiding is one line of CSS per rule, so bringing something back is just dropping its line.
  // This ending matches everything. It's there so the line outranks the site's own CSS.
  const FIRMLY = ":not(#_#_)";
  const sheet = document.createElement("style");

  // Most of what a pop-up does to the page can be undone with CSS as well.
  const THAW = {
    scroll: `html${FIRMLY}{overflow:hidden auto!important}body${FIRMLY}{overflow:visible!important}`,
    place: `body${FIRMLY}{position:static!important;width:auto!important;max-width:none!important;height:auto!important;max-height:none!important}`,
    clicks: `body${FIRMLY}{pointer-events:auto!important}`,
  };

  // Everything beside a thing, and beside whatever it's in: the rest of the page.
  function beside(el) {
    const rest = [];
    for (let up = el; up.parentElement && up !== document.body; up = up.parentElement) {
      rest.push(...[...up.parentElement.children].filter(one => one !== up));
    }
    return rest;
  }

  function apply() {
    const freezing = here().filter(({ find, locked }) => locked && document.querySelector(find));
    const thaw = new Set(freezing.flatMap(({ locked }) => locked).map(how => THAW[how]));
    const css = [...here().map(({ find }) => `${find}${FIRMLY}{display:none!important}`), ...thaw].join("\n");
    if (sheet.textContent !== css) sheet.textContent = css;
    if (!sheet.isConnected) document.documentElement.append(sheet);

    for (const { find, locked } of freezing) {
      for (const el of document.querySelectorAll(find)) {
        // A dialog has to be closed, not just hidden, or the page behind it stays blocked.
        if (locked.includes("dialog") && el.matches(":modal")) el.close();
        if (locked.includes("inert")) wake(find, el);
      }
    }
    if (here().some(({ locked }) => locked)) {
      refrozen.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["open", "inert"] });
    } else refrozen.disconnect();
  }

  // Some pop-ups switch off the rest of the page, so nothing in it can be clicked.
  const woken = new Map(); // what was switched back on, by the pop-up that had switched it off
  function wake(find, el) {
    for (const part of beside(el).filter(one => one.inert)) {
      part.inert = false;
      woken.set(find, (woken.get(find) ?? new Set()).add(part));
    }
  }

  // Leave the page the way the site had it.
  function freezeAgain({ find, locked = [] }) {
    woken.get(find)?.forEach(part => { part.inert = true; });
    woken.delete(find);
    const dialog = locked.includes("dialog") && document.querySelector(find);
    if (dialog && !dialog.open) dialog.showModal();
  }

  // Sites change under us: they open a dialog again, freeze the page again, rebuild it, or swap
  // pages without loading a new one. Check the list when they do, at most once a frame.
  let due = 0;
  const again = () => { due ||= requestAnimationFrame(() => { due = 0; apply(); }); };
  const refrozen = new MutationObserver(again);
  new MutationObserver(again).observe(document.documentElement, { childList: true });
  navigation.addEventListener("currententrychange", () => apply());

  // ---------- Remembering ----------
  // Saving happens one step at a time and always starts from what's stored, so quick
  // picks and other tabs on the same site can't overwrite each other.
  let line = Promise.resolve();
  const inTurn = act => (line = line.then(act, act));
  const stored = async () => (await chrome.storage.local.get(key))[key] ?? [];
  const store = list => list.length ? chrome.storage.local.set({ [key]: list }) : chrome.storage.local.remove(key);

  async function change(edit) {
    rules = edit(rules);
    apply();
    if (kept) await inTurn(async () => store(edit(await stored())));
  }
  chrome.storage.onChanged.addListener(changes => {
    if (kept && changes[key]) inTurn(async () => { rules = await stored(); apply(); });
  });

  return {
    here,
    beside,
    get kept() { return kept; },
    get empty() { return !rules.length; },
    count: () => here().reduce((sum, { find }) => sum + document.querySelectorAll(find).length, 0),
    // Adds a rule, taking the place of any others you name.
    add: (rule, ...others) => change(list => [...without(list, [rule, ...others]), rule]),
    remove(...some) {
      const saved = change(list => without(list, some));
      some.forEach(freezeAgain);
      return saved;
    },
    // From now on this site's list is saved, together with anything saved for it before.
    keep() {
      kept = true;
      return inTurn(async () => {
        const mine = rules;
        rules = [...without(await stored(), mine), ...mine];
        apply();
        if (mine.length) await store(rules);
      });
    },
  };
})();
