// The saucer. The toolbar button runs this file in the page you're looking at. Click a
// thing and it's beamed up. Pressing the button again puts the saucer away.
(() => {
  if (globalThis.saucer) { globalThis.saucer.leave(); return; }

  // ---------- What it's made of ----------
  // It lives in a closed shadow root in Chrome's top layer, so the page can't restyle or cover it.
  const host = document.createElement("beam-away");
  host.popover = "manual";
  host.style.cssText = "all:initial!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;overflow:visible!important;pointer-events:none!important;color-scheme:dark!important";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `
    <style>
      *{box-sizing:border-box;margin:0}
      [hidden]{display:none!important}
      .shield{position:fixed;inset:0;cursor:pointer}
      .shield,.bar{pointer-events:auto}
      .mark,.light,.ship{position:fixed;left:0;top:0}
      .mark{border:3px dashed #8ff0d2;border-radius:10px;box-shadow:0 0 0 200vmax #0a201b73}
      .light{width:100%;height:100%}
      .ship{width:72px;filter:drop-shadow(0 4px 6px #0a201b80)}
      .ship svg{display:block;width:100%;animation:bob 2.2s ease-in-out infinite alternate}
      @keyframes bob{to{translate:0 5px}}
      .bar{position:fixed;width:min(372px,calc(100vw - 24px));padding:14px 16px;border-radius:18px;background:#1d4c3f;color:#fff1c9;font:16px/1.4 ui-rounded,"Trebuchet MS",system-ui,sans-serif;box-shadow:inset 0 2px #2f6d5b,0 6px 24px #0a201b99}
      .bottom{bottom:16px}.top{top:16px}.left{left:16px}.right{right:16px}
      .says{font-weight:600;overflow-wrap:anywhere}
      .keys{margin-top:8px;color:#c9dccb;font-size:14px}
      .row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
      button{min-height:40px;padding:0 14px;border:0;border-radius:11px;background:#2b6454;color:#fff1c9;font:600 15px/1 ui-rounded,"Trebuchet MS",system-ui,sans-serif;cursor:pointer}
      button:hover{background:#357564}
      button:focus-visible{outline:3px solid #fff1c9;outline-offset:2px}
      .main{background:#ff7a5c;color:#2b0d05}
      .main:hover{background:#ff9077}
      @media(hover:none){.keys{display:none}}
      @media(prefers-reduced-motion:reduce){.ship svg{animation:none}}
    </style>
    <div class="shield"></div>
    <div class="mark" hidden></div>
    <svg class="light" aria-hidden="true"><defs><linearGradient id="glow" x2="0" y2="1"><stop stop-color="#fff1c9" stop-opacity=".75"/><stop offset="1" stop-color="#fff1c9" stop-opacity=".12"/></linearGradient></defs><path fill="url(#glow)"/></svg>
    <div class="ship" aria-hidden="true"><svg viewBox="0 6 64 50"><path fill="#8ff0d2" d="M17 34c0-24 30-24 30 0z"/><path fill="#d9fff2" d="M22 31c0-8 4-12 9-13-3 4-4 8-4 13z"/><path fill="#8da5a2" d="M2 38c0 18 60 18 60 0z"/><ellipse cx="32" cy="37" rx="30" ry="9" fill="#dfe9e5"/><ellipse cx="32" cy="35" rx="17" ry="4" fill="#a9bdb9"/><g fill="#ff7a5c"><circle cx="13" cy="44" r="3"/><circle cx="25" cy="47" r="3"/><circle cx="39" cy="47" r="3"/><circle cx="51" cy="44" r="3"/></g></svg></div>
    <div class="bar" role="group" aria-label="Beam Away">
      <p class="says" role="status"></p>
      <p class="keys">Arrow keys pick a bigger or smaller piece. Z undoes, Esc stops.</p>
      <div class="row">
        <button class="main" data-do="keep">Keep it gone</button>
        <button data-do="more"></button>
        <button data-do="undo">Undo</button>
        <button data-do="back">Bring it all back</button>
        <button data-do="leave">Done</button>
      </div>
    </div>`;
  const { describe, othersLike } = finder;
  const $ = selector => root.querySelector(selector);
  const mark = $(".mark"), light = $(".light"), ship = $(".ship"), bar = $(".bar");
  const site = location.hostname.replace(/^www\./, "");
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

  // ---------- Pointing ----------
  let target = null;       // what the light is on
  let mouse = null;        // where you last pointed
  let steps = [];          // smaller pieces to go back down to with the down arrow
  let byKeys = false;      // whether the target was picked with the arrow keys
  const leaving = new Set(); // things on their way up
  let trips = 0;           // how many things are in the air. The saucer holds still for them.

  const boxOf = el => el.getBoundingClientRect();
  const isIn = ({ left, right, top, bottom }, { x, y }) => x > left && x < right && y > top && y < bottom;
  const isSeen = el => { const { width, height } = boxOf(el); return width > 4 && height > 4; };
  const isFixed = el => getComputedStyle(el).position === "fixed";
  const isPage = el => !el || el === document.documentElement || el === document.body;
  const sameBox = (a, b) => ["left", "top", "right", "bottom"].every(side => Math.abs(a[side] - b[side]) < 6);
  const STANDS_ALONE = "img,video,canvas,iframe,svg,picture,button,input,select,textarea,embed,object";

  // Everything at a spot on the screen, from the top down, without the saucer itself.
  const stackAt = (x, y) => document.elementsFromPoint(x, y).filter(one => one !== host);

  // Whether the rest of the page lies under a thing. Look down the middle of the window or, in
  // case the page is switched off, see how much of the window is filled by what's beside it.
  function hasPageUnder(el) {
    const isOther = one => !isPage(one) && !one.contains(el) && !el.contains(one);
    if ([.1, .3, .5, .7, .9].some(part => stackAt(innerWidth / 2, innerHeight * part).some(isOther))) return true;
    const filled = gone.beside(el).filter(one => one !== host && !isFixed(one)).reduce((sum, one) => {
      const { left, right, top, bottom } = boxOf(one);
      return sum + Math.max(Math.min(right, innerWidth) - Math.max(left, 0), 0) * Math.max(Math.min(bottom, innerHeight) - Math.max(top, 0), 0);
    }, 0);
    return filled > innerWidth * innerHeight * .3;
  }

  // The next thing out that has a box of its own, or nothing at the edge of the page.
  function outer(el) {
    let up = el.parentElement;
    while (!isPage(up) && getComputedStyle(up).display === "contents") up = up.parentElement;
    return isPage(up) ? null : up;
  }

  // Cookie boxes, chat bubbles, dialogs: things that float over the page. A bar along the top
  // or a tall menu down the side is usually part of the site, so those don't count.
  function isPopUp(el, stack) {
    if (el.matches("dialog:modal")) return true;
    if (!isFixed(el) || !stack.includes(el)) return false;
    const { width, height, top } = boxOf(el);
    if (top > 8 && height < innerHeight * .8) return true;
    // Many pop-ups sit in a layer that covers the window and blocks the page under it.
    return width > innerWidth * .9 && height > innerHeight * .9 && hasPageUnder(el);
  }

  // The thing at a spot on the screen. It steps out from a word to its paragraph, from a
  // picture to a frame of the same size, and from any part of a pop-up to the whole pop-up.
  function at(x, y) {
    const stack = stackAt(x, y);
    let el = stack.find(one => ![...leaving].some(thing => thing.contains(one)));
    if (isPage(el)) return null;
    el = el.closest("svg") ?? el;
    const isInText = () => getComputedStyle(el).display === "inline" && !el.matches(STANDS_ALONE);
    for (let up = outer(el); up && (!isSeen(el) || isInText() || sameBox(boxOf(el), boxOf(up))); up = outer(el)) el = up;
    for (let up = el.parentElement; !isPage(up); up = up.parentElement) if (isPopUp(up, stack)) el = up;
    return el;
  }

  function aim(el) {
    target = el ?? null;
    mark.hidden = !target;
    light.style.display = target ? "" : "none";
    fly();
  }

  // The next smaller piece, toward the mouse if it's over the target.
  function smaller() {
    const inside = mouse ? stackAt(mouse.x, mouse.y).filter(one => one !== target && target.contains(one)) : [];
    return inside.findLast(one => isSeen(one) && !sameBox(boxOf(one), boxOf(target))) ?? [...target.children].find(isSeen);
  }

  // Pick with the keys, and scroll there if it's out of view.
  function pick(el) {
    if (!el) return;
    byKeys = true;
    aim(el);
    el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: calm ? "auto" : "smooth" });
  }

  const nextTo = (el, way) => { do el = el[way]; while (el && !isSeen(el)); return el; };
  const STEP = {
    ArrowUp() {
      let up = outer(target);
      while (up && sameBox(boxOf(up), boxOf(target))) up = outer(up);
      if (up) { steps.push(target); pick(up); }
    },
    ArrowDown() { pick(steps.pop() ?? smaller()); },
    ArrowLeft() { steps = []; pick(nextTo(target, "previousElementSibling")); },
    ArrowRight() { steps = []; pick(nextTo(target, "nextElementSibling")); },
  };

  // ---------- Flying ----------
  // Every frame, the saucer and its light move a quarter of the way to where they should be.
  const now = { x: innerWidth + 80, y: -80, left: innerWidth, top: 0, right: innerWidth, bottom: 0 };
  let frame = 0;

  function goal() {
    if (!target?.isConnected) {
      const x = mouse?.x ?? innerWidth / 2, y = Math.max((mouse?.y ?? 120) - 80, 6);
      return { x, y, left: x, right: x, top: y + 40, bottom: y + 40 };
    }
    const box = boxOf(target);
    const left = Math.max(box.left, 3), right = Math.min(box.right, innerWidth - 3);
    const top = Math.max(box.top, 3), bottom = Math.min(box.bottom, innerHeight - 3);
    return { left, right, top, bottom, x: Math.min(Math.max((left + right) / 2, 40), innerWidth - 40), y: Math.max(top - 60, 6) };
  }

  function fly() {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      if (trips) return;
      const to = goal();
      let left = 0;
      for (const side in to) {
        now[side] += (to[side] - now[side]) * (calm ? 1 : .25);
        left = Math.max(left, Math.abs(to[side] - now[side]));
      }
      ship.style.translate = `${now.x - 36}px ${now.y}px`;
      mark.style.translate = `${now.left}px ${now.top}px`;
      mark.style.width = `${Math.max(now.right - now.left, 0)}px`;
      mark.style.height = `${Math.max(now.bottom - now.top, 0)}px`;
      light.querySelector("path").setAttribute("d", `M${now.x - 15} ${now.y + 42}h30L${now.right} ${now.bottom}H${now.left}z`);
      if (left > .5) fly();
    });
  }

  // Lift the real thing into the saucer, or set it back down. Where it ends up is measured
  // first, because the page may already have moved or scaled it.
  async function carry(el, down) {
    if (calm || !isSeen(el)) return;
    trips++;
    const trial = el.animate([{ scale: .04 }, { scale: .04 }], { duration: 1000 });
    const { left, right, top, bottom } = boxOf(el);
    trial.cancel();
    const trip = el.animate([
      { translate: "0 0", scale: 1, opacity: 1 },
      { opacity: 1, offset: .75 },
      { translate: `${now.x - (left + right) / 2}px ${now.y + 34 - (top + bottom) / 2}px`, scale: .04, opacity: 0 },
    ], { duration: 460, easing: "cubic-bezier(.45,0,.8,.5)", direction: down ? "reverse" : "normal", fill: "both" });
    if (!down) ship.firstElementChild.animate([{ scale: 1 }, { scale: "1.16 .82" }, { scale: 1 }], { duration: 260, delay: 400 });
    await Promise.race([Promise.allSettled([trip.finished]), new Promise(done => setTimeout(done, 700))]);
    trips--;
    return trip;
  }

  // ---------- Beaming ----------
  function isMostOfThePage(el) {
    const all = document.body.innerText.length;
    return all > 400 && (el.innerText?.length ?? 0) > all * .6 && !el.matches("dialog") && !(isFixed(el) && hasPageUnder(el));
  }

  let alike = null; // the last pick and the others like it, for the "more like it" button

  async function take(el) {
    if (!el) return;
    if (isMostOfThePage(el)) return update("That's most of the page. Point at a smaller piece.");
    const rule = describe(el), kind = othersLike(el);
    const next = byKeys && (nextTo(el, "nextElementSibling") ?? nextTo(el, "previousElementSibling") ?? outer(el));
    leaving.add(el);
    steps = [];
    target = null;
    mark.hidden = true;
    const trip = await carry(el);
    if (el.contains(host)) document.documentElement.append(host); // before the dialog it sits in goes
    const saved = gone.add(rule);
    trip?.cancel();
    leaving.delete(el);
    alike = kind && { rule, ...kind };
    settle();
    if (next) pick(next); else look();
    await saved;
    update();
  }

  const inView = finds => finds.flatMap(find => [...document.querySelectorAll(find)]).filter(el => {
    const { top, bottom } = boxOf(el);
    return isSeen(el) && bottom > 0 && top < innerHeight;
  }).slice(0, 12);

  // The picks that are hiding something on the page right now.
  const active = () => gone.here().filter(({ find }) => document.querySelector(find));

  const actions = {
    async more() {
      const { rule, find } = alike;
      alike = null;
      const trips = await Promise.all(inView([find]).map(el => carry(el)));
      await gone.add({ find }, rule);
      trips.forEach(trip => trip?.cancel());
      look();
      update();
    },
    async undo() {
      const rule = active().at(-1);
      if (rule) await bringBack(rule);
    },
    back: () => bringBack(...active()),
    async keep() {
      if (!canKeep()) return;
      update(`Choose Allow, and what you beam up on ${site} stays gone. Nothing is sent anywhere.`);
      const yes = await chrome.runtime.sendMessage({ ask: "keep" });
      if (yes) await gone.keep();
      update(yes ? undefined : "OK. It all comes back when you reload.");
    },
    leave,
  };

  const canKeep = () => active().length > 0 && !gone.kept && site !== "";

  async function bringBack(...rules) {
    alike = null;
    await gone.remove(...rules);
    settle();
    const back = inView(rules.map(rule => rule.find));
    (await Promise.all(back.map(el => carry(el, true)))).forEach(trip => trip?.cancel());
    look();
    update();
  }

  // ---------- The little panel ----------
  function update(note) {
    if (!stopListening.signal.aborted) write(note);
    chrome.runtime.sendMessage({ ask: "count", number: gone.count() });
  }

  function write(note) {
    const number = gone.count(), here = active();
    const things = number === 1 ? "1 thing" : `${number} things`, stay = number === 1 ? "stays" : "stay";
    const onlyHere = here.filter(rule => rule.page).length;
    $(".says").textContent = note ?? (
      !number ? "Click anything to beam it up."
      : !gone.kept ? `${things} gone, until you reload.`
      : !onlyHere ? `${things} ${stay} gone on ${site}.`
      : onlyHere === here.length ? `${things} ${stay} gone on this page.`
      : `${things} ${stay} gone, some on this page only.`);
    const shown = { keep: canKeep(), more: alike, undo: number, back: here.length > 1, leave: true };
    for (const button of root.querySelectorAll("button")) button.hidden = !shown[button.dataset.do];
    if (alike) $("[data-do=more]").textContent = `And ${alike.others.length} more like it`;
    findCorner();
  }

  // Sit in the corner that covers the fewest small pinned things, such as a chat button or a
  // cookie box, and stay put when it's a tie.
  let corner = "bottom left";
  function findCorner() {
    const isPinned = el => isFixed(el) && boxOf(el).width < innerWidth * .7;
    const covered = spot => {
      bar.className = `bar ${spot}`;
      const { left, top, width, height } = boxOf(bar);
      return [.05, .5, .95].flatMap(across => [.1, .5, .9].map(down => stackAt(left + width * across, top + height * down)))
        .filter(stack => stack.some(isPinned)).length;
    };
    const spots = [corner, "bottom left", "bottom right", "top left", "top right"].map(spot => ({ spot, covered: covered(spot) }));
    corner = spots.reduce((best, one) => one.covered < best.covered ? one : best).spot;
    bar.className = `bar ${corner}`;
  }

  // A page dialog blocks everything outside it, the saucer included. While one is open, sit inside it.
  function settle() {
    if (stopListening.signal.aborted) return; // it has left
    const home = [...document.querySelectorAll("dialog:modal")].at(-1) ?? document.documentElement;
    if (host.parentNode !== home) home.append(host);
    if (!host.matches(":popover-open")) host.showPopover();
  }

  // ---------- Listening ----------
  // Aim at whatever is under the mouse now, unless you've picked something with the keys.
  function look() {
    if (trips || (byKeys && target?.isConnected)) return;
    byKeys = false;
    aim(mouse && !isIn(boxOf(bar), mouse) ? at(mouse.x, mouse.y) : null);
  }

  function onMove({ clientX: x, clientY: y }) {
    settle();
    if (mouse && Math.hypot(x - mouse.x, y - mouse.y) < 3) return; // a shaky hand, not a new spot
    mouse = { x, y };
    steps = [];
    byKeys = false;
    look();
  }

  function onClick({ isTrusted, detail, clientX: x, clientY: y }) {
    if (!isTrusted || detail > 1) return; // the second half of a double click isn't a new pick
    take(target?.isConnected && isIn(boxOf(target), { x, y }) ? target : at(x, y));
  }

  function onKey(event) {
    if (!event.isTrusted || event.metaKey || event.altKey || (event.ctrlKey && event.key.toLowerCase() !== "z")) return;
    if (root.activeElement && ["Enter", " "].includes(event.key)) return; // you're on one of the buttons
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const act = {
      Enter: () => take(target), z: actions.undo, k: actions.keep, Escape: leave,
    }[key] ?? (STEP[key] && (() => target ? STEP[key]() : pick(at(innerWidth / 2, innerHeight / 2))));
    if (!act) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    act();
  }

  // The shield is on top, so scrolling over a part of the page that scrolls by itself needs a hand.
  function onWheel({ deltaY, clientX, clientY }) {
    for (let el = at(clientX, clientY); !isPage(el); el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el.scrollBy(0, deltaY);
    }
  }

  const stopListening = new AbortController();
  const listen = (on, type, act, options) => on.addEventListener(type, act, { signal: stopListening.signal, ...options });
  listen(window, "pointermove", onMove, { capture: true });
  listen(window, "keydown", onKey, { capture: true });
  listen(window, "scroll", () => { look(); fly(); }, { capture: true, passive: true });
  listen(window, "resize", () => { findCorner(); fly(); });
  listen(navigation, "currententrychange", () => update());
  listen($(".shield"), "wheel", onWheel, { passive: true });
  listen($(".shield"), "click", onClick);
  listen(bar, "mousedown", event => event.preventDefault()); // keep the keyboard with the page
  listen(bar, "click", event => { if (event.isTrusted) actions[event.target.closest("button")?.dataset.do]?.(); });
  // The page shouldn't hear any of this, or its menus and links would react.
  for (const type of ["click", "dblclick", "auxclick", "contextmenu", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchend"]) {
    listen(host, type, event => event.stopPropagation());
  }

  // ---------- Coming and going ----------
  // Keep the light on things that move by themselves, as they do while a page is still loading.
  const follow = setInterval(() => { if (target && !target.isConnected) look(); fly(); }, 250);

  function leave() {
    delete globalThis.saucer;
    stopListening.abort();
    clearInterval(follow);
    for (const part of [$(".shield"), mark, light, bar]) part.remove();
    cancelAnimationFrame(frame);
    if (calm) host.remove();
    else ship.animate([{ translate: `${now.x - 36}px ${now.y}px` }, { translate: `${innerWidth + 60}px -90px` }], { duration: 420, easing: "ease-in", fill: "forwards" })
      .onfinish = () => host.remove();
    if (gone.kept && gone.empty && !trips) chrome.runtime.sendMessage({ ask: "letGo" }); // nothing left to keep here
  }

  globalThis.saucer = { leave };
  window.focus(); // so the keys work even if you were last in a video or another frame
  settle();
  update();
  aim(null);
  (async () => {
    if (!gone.kept && await chrome.runtime.sendMessage({ ask: "isKept" })) { await gone.keep(); update(); }
  })();
})();
