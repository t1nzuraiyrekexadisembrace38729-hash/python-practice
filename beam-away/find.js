// Works out how to find a thing again the next time you open the page. If the site gave it a
// name, that name is used on the whole site. If not, its place on this one page is used.
globalThis.finder ??= (() => {
  const isPage = el => !el || el === document.documentElement || el === document.body;

  // Words for a part that can hold one thing now and another later, or that turns up all over.
  // An id made only of these ("main-content", "modal-close") isn't the name of one thing.
  const HOLDERS = `root app next gatsby nuxt react vue ember radix headlessui mui chakra mantine cdk mat ngb yui ext gwt rc el
    tippy popper aria ui id uid gen node view views main content contents page pages body screen slot outlet mount portal container
    wrapper wrap inner outer layer layout modal overlay dialog popup popover backdrop drawer sheet lightbox dropdown tooltip alert
    toast toaster snackbar notification notifications message messages close dismiss`.split(/\s+/);
  // Words that say how something looks, or what every site calls its parts. Neither is a class
  // made only of these ("mt-4", "card-body").
  const PLAIN = `m mt mb ml mr mx my p pt pb pl pr px py w h x y t b l r s e min max gap space size inset top left right bottom
    middle center start end between around evenly stretch auto full fit none all z order opacity duration ease flex grid block
    inline table hidden relative absolute fixed sticky static float clear clearfix align row rows col cols column columns span
    nowrap fluid box items item justify self place text font bg background border rounded shadow overflow cursor pointer select
    scroll visible bold medium semibold light dark normal sans serif mono white black gray grey red blue green yellow transparent
    xs sm md lg xl xxl small large big tiny d g sr only truncate uppercase lowercase capitalize underline italic transition
    transform group section area part element component module base default primary secondary card btn button link links list
    title heading headline subtitle description label icon image img media picture figure photo post posts article entry story
    comment comments reply review reviews product products slide slides question answer result results user topic thread nav menu
    header footer head foot form input field tab tabs panel widget tile cell aspect video square animate spin pulse divide ring
    object cover contain snap touch resize leading tracking line clamp break words whitespace prose antialiased blur isolate
    origin rotate scale translate basis grow shrink outline accent fill stroke collapse reverse first last odd even peer hide
    show mobile desktop tablet phone up down next prev previous back more play pause open cancel ok expand share like edit delete
    remove add save send submit option options settings toggle trigger control controls action actions arrow`.split(/\s+/);
  const NOT_FOR_IDS = new Set(HOLDERS), NOT_FOR_CLASSES = new Set([...HOLDERS, ...PLAIN]);
  // Classes that say what a thing is doing right now ("menu-open", "is-active"), so they won't last.
  const COMES_AND_GOES = /^(is|has|js|no|ng|v|active|current|selected|hover|focus|load(ed|ing)|animate[ds]?|fade)[-_]|(^|[-_])(active|open(ed)?|closed?|show(n|ing)?|visible|hidden|hover|focus(ed)?|selected|current|load(ed|ing)|animat\w*|enter|leave|fade|in|out|on|off)$/i;
  const wordsIn = name => name.split(/[-_\d]+|(?<=[a-z])(?=[A-Z])/).filter(Boolean).map(word => word.toLowerCase());

  // Pairs of letters that English words don't have.
  const ODD = /q[^u]|j[^aeiou]|v[bcdfghjkmnpqstwxz]|x[bdfgjkmnrsvwz]|z[bcdfghjkmnpqrstvwx]|[cfghkmpstw]v|[cfghklmpstvwz]j|[bcdfghkmpstvwz]x|[bcdfghkmpsvwx]z/;

  // Written by a person ("cookie-banner"), not made up by a build tool ("css-1x9ab2", "iTATbz").
  function readsWell(name) {
    const words = wordsIn(name), hasParts = /[-_]/.test(name);
    return words.length > 0 && name.length < 50
      && !/\d[a-z]|\d{2}|[^\w-]/i.test(name) && !/[A-Z]{2}[a-z]|__(?=\w*[A-Z])\w{5,8}$/.test(name)
      && (words.length < 3 || words.join("").length >= words.length * 2.5)
      && words.every(word => word === "gdpr" || (/[aeiouy]/.test(word) ? hasParts || !ODD.test(word) : word.length < (hasParts ? 4 : 3)));
  }
  const isName = (name, plain) => readsWell(name) && wordsIn(name).some(word => !plain.has(word));
  const isLabel = text => text.length < 60 && !/\d{2}/.test(text)
    && text.toLowerCase().split(/[^a-z]+/).some(word => word.length > 1 && !NOT_FOR_CLASSES.has(word));

  // The classes that stay with a thing. Next to a "sc-..." class, one made of letters alone is machine-made too.
  const steady = el => [...el.classList].filter(name => !COMES_AND_GOES.test(name));
  const chosen = el => steady(el).filter(name => readsWell(name) && !(/^[a-z]{5,7}$/i.test(name) && /(^|[ -])sc-/.test(el.className)));

  // The names a thing goes by, as CSS selectors, most reliable first. Any id that reads well
  // will do as a landmark on the way to something else.
  function namesOf(el, asLandmark) {
    const tag = CSS.escape(el.localName), id = el.getAttribute("id") ?? "";
    const names = [];
    if (id && (asLandmark ? readsWell(id) : isName(id, NOT_FOR_IDS))) names.push(`#${CSS.escape(id)}`);
    const numbered = id.match(/^[a-z][a-z_-]*[_-](?=\d)/i)?.[0]; // "ad-slot-" in "ad-slot-4821"
    if (numbered && isName(numbered, NOT_FOR_CLASSES)) names.push(`${tag}[id^="${CSS.escape(numbered)}"]`);
    if (tag.includes("-") && isName(el.localName, NOT_FOR_IDS)) names.push(tag); // a part the site made itself, like <news-ticker>
    for (const attribute of ["data-testid", "aria-label", ...(tag === "iframe" ? ["title"] : [])]) {
      const value = el.getAttribute(attribute);
      if (value && isLabel(value)) names.push(`${tag}[${attribute}="${CSS.escape(value)}"]`);
    }
    for (const name of chosen(el)) if (isName(name, NOT_FOR_CLASSES)) names.push(`${tag}.${CSS.escape(name)}`);
    return names;
  }

  const findsOnly = (find, el) => { const all = document.querySelectorAll(find); return all.length === 1 && all[0] === el; };

  // How a thing looks to CSS: its classes and role or, when it has neither, those of
  // something directly inside it.
  function looksOf(el) {
    const marks = one => steady(one).map(name => `.${CSS.escape(name)}`).join("")
      + (one.hasAttribute("role") ? `[role="${CSS.escape(one.getAttribute("role"))}"]` : "");
    return marks(el) || [...el.children].filter(marks).map(one => `:has(>${CSS.escape(one.localName)}${marks(one)})`)[0] || "";
  }

  // One step on the way down to a thing: its tag, plus a class or its place in line when
  // it has neighbours of the same kind. The thing itself also has to look the same.
  function step(el, isLast) {
    const tag = CSS.escape(el.localName), twins = [...el.parentElement.children].filter(one => one.localName === el.localName);
    const tellsApart = looks => looks && twins.filter(one => one.matches(tag + looks)).length === 1;
    const nth = `:nth-of-type(${twins.indexOf(el) + 1})`;
    if (isLast) return tag + (tellsApart(looksOf(el)) ? "" : nth) + looksOf(el);
    if (twins.length === 1) return tag;
    return tag + (chosen(el).map(name => `.${CSS.escape(name)}`).find(tellsApart) ?? nth);
  }

  function whereIs(el) {
    const own = namesOf(el);
    const name = own.find(find => findsOnly(find, el));
    if (name) return { find: name };

    // No name of its own: say where it sits, counting from the nearest thing that has one.
    let path = "";
    for (let up = el; ; up = up.parentElement) {
      const start = isPage(up) ? up.localName : up !== el && namesOf(up, true).find(find => findsOnly(find, up));
      if (start) {
        const inside = !isPage(up) && own.map(find => `${start} ${find}`).find(find => findsOnly(find, el));
        return inside ? { find: inside } : { find: start + path, page: location.pathname };
      }
      path = `>${step(up, up === el)}${path}`;
    }
  }

  // What a pop-up does to the page behind it.
  function freezeBy(el) {
    const isDialog = el.matches("dialog:modal");
    let floats = isDialog;
    for (let up = el; !floats && !isPage(up); up = up.parentElement) floats = /fixed|absolute/.test(getComputedStyle(up).position);
    if (!floats) return [];
    const { documentElement: html, body } = document, { position, pointerEvents } = getComputedStyle(body);
    const isHeld = [html, body].some(one => getComputedStyle(one).overflowY === "hidden");
    return [
      isDialog && "dialog",
      isHeld && Math.max(html.scrollHeight, body.scrollHeight) > innerHeight + 20 && "scroll",
      position === "fixed" && "place",
      pointerEvents === "none" && "clicks",
      gone.beside(el).some(one => one.inert && one.getBoundingClientRect().height > innerHeight / 2) && "inert",
    ].filter(Boolean);
  }

  // The rule for one thing. gone.js explains its parts.
  function describe(el) {
    const locked = freezeBy(el);
    return { ...whereIs(el), ...(locked.length > 0 && { locked }) };
  }

  // Others of the same kind, such as every "Sponsored" card in a list.
  function othersLike(el) {
    const kinds = namesOf(el).filter(find => !find.startsWith("#")).map(find =>
      ({ find, others: [...document.querySelectorAll(find)].filter(one => one !== el && one.getBoundingClientRect().height > 4) }));
    return kinds.filter(kind => kind.others.length).sort((a, b) => a.others.length - b.others.length)[0] ?? null;
  }

  return { describe, othersLike };
})();
