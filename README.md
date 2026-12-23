# python-practice

## Crash site

A puzzle game written in Python that runs in your browser. You are a small alien in a hayfield. Collect your ship parts, then get back to the saucer. Every turn you take, each searchlight swings a quarter turn. If a light lands on you, you are spotted.

### Play it

In this folder, run:

```
python3 -m http.server
```

Then open http://localhost:8000. You need to be online, because the page loads Brython, the Python that runs in the browser. Opening `index.html` by double-clicking it won't work, because browsers won't let a page opened that way read `crash_site.py`.

| Key | What it does |
| --- | --- |
| Arrow keys or WASD | Move |
| Space | Wait a turn |
| Z | Undo |
| R | Restart |
| H | Hint |
| Enter | Next level, once you're home |

You can also click or tap the field on the side you want to go.

Dashed squares are lit next turn. Hay, other lights and your saucer all block a beam. A level turns gold when you finish it in the fewest turns possible.

### Add a level

Levels are text maps near the top of `crash_site.py`:

```python
("Soft landing", "The tip shown under the name.", """
    S..#.
    .....
    ..^..
    ....p
    .#...
"""),
```

| Square | Meaning |
| --- | --- |
| `S` | Saucer, where you start and finish |
| `p` | Ship part |
| `#` | Hay bale |
| `.` | Open field |
| `^` `>` `v` `<` | Light facing that way, turning clockwise |
| `U` `R` `D` `L` | Light facing up, right, down or left, turning the other way |

Copy a level, change the squares, then check it:

```
python3 crash_site.py
```

That prints the fewest turns each level needs, or `CANNOT BE WON` if there is no way home. Reload the page and the new level is in the list.

### Files

- `crash_site.py`: the rules, the levels and the solver.
- `index.html`: draws the game and passes your moves to `crash_site.py`.

Python runs in the page through [Brython](https://brython.info) 3.15.1, loaded from cdnjs.

## Beam Away

A Chrome extension. Click anything on a web page and a little saucer beams it up. Undo drops it back, and you can keep it gone every time you visit.

![The saucer beaming an ad, a chat button, a cookie bar and four promos off a page](pictures/beam-away.gif)

### Install it

1. Open `chrome://extensions` and turn on **Developer mode** at the top right.
2. Click **Load unpacked** and choose the `beam-away` folder. If you have the zip, unzip it first. Chrome runs the extension from that folder, so leave it where it is.
3. Click the puzzle piece in the toolbar, then the pin next to Beam Away.

### Use it

Click the saucer in the toolbar, or press Alt+Shift+U. Then click things on the page.

| Key | What it does |
| --- | --- |
| Enter | Beam it up |
| Up, Down | Pick a bigger or smaller piece |
| Left, Right | Pick the thing before or after |
| Z | Undo |
| K | Keep it gone |
| Esc | Put the saucer away |

Things come back when you reload, unless you choose **Keep it gone**. Chrome then asks, once for each site, whether Beam Away may "read and change your data" there. It needs that to hide things while the page loads. Your list stays in your browser and nothing is sent anywhere. If you bring everything back, it gives up its access to the site.

A thing the site has given a name stays gone on the whole site. A thing without one stays gone on that page only, so it can't hide something else elsewhere. If a site changes its design, a thing may come back. Beam it up again.

Chrome keeps extensions off its own pages and the Web Store. The toolbar button says `no` there.

### Files

- `manifest.json`: the name, the permissions and the shortcut.
- `background.js`: the toolbar button, and the list of sites where things stay gone.
- `beam.js`: the saucer, the picking and the panel.
- `find.js`: works out how to find a thing again next time.
- `gone.js`: the list of what's gone, and the hiding itself.
- `keep.js`: hides things while a page loads.

After you change a file, click the round arrow on Beam Away's card in `chrome://extensions`, then reload the page you're trying it on.
