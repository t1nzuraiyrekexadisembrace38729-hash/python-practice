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
