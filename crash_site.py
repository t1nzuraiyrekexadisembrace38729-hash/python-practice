"""Crash site: the rules, the levels and a solver.

You are a small alien in a hayfield. Collect every ship part, then get back to
the saucer. Each time you take a turn, every searchlight swings a quarter turn.
If a light lands on you, you are spotted.

index.html runs this same file in the browser and only draws what it reports.
Run `python3 crash_site.py` to see the fewest turns each level needs.
"""

# How to read a map:
#   S saucer    p ship part    # hay bale    . open field
#   ^ > v <     a light facing that way, turning clockwise
#   U R D L     a light facing up, right, down or left, turning the other way
# To add a level, copy one, change the squares, and run this file to check it.
LEVELS = [
    ("Soft landing", "Every turn you take, the light turns too. Dashed squares are lit next, so don't be on one.", """
        S..#.
        .....
        ..^..
        ....p
        .#...
    """),
    ("Duck and wait", "This light sweeps the long row every fourth turn. Get behind the hay before it comes back.", """
        .#####
        .#...#
        S....<
        ##.#.#
        #..#p#
        ######
    """),
    ("Short cut", "Hay and other lights block a beam. So does your saucer, so you are always safe inside it.", """
        #.....
        .#.#..
        ..<p..
        S...>.
        ......
        ...##.
    """),
    ("Far corner", "Spotted? Undo goes back as many turns as you like.", """
        ..p#..
        ...<.#
        ....#.
        ......
        #.v.#.
        ...S..
    """),
    ("Three in the hay", "", """
        .......
        ..p.v..
        #<..#..
        S.<..##
        ...p.#.
        ......#
        ...##..
    """),
    ("Wrong way round", "Look at the arrow on each light. These turn the other way.", """
        .......
        ...#...
        #.##...
        Rp..U#.
        ..##...
        ...p.D.
        #.#...S
    """),
    ("Crosswinds", "", """
        .##.##S
        ....^..
        ...>...
        >p...p.
        ..#..#.
        #......
        ...#...
    """),
    ("Back and forth", "", """
        .p..#..
        #......
        #..#>..
        S.v.#.#
        ....#..
        .U.....
        #p.#...
    """),
    ("The long row", "", """
        .#.p....
        .##^..##
        #....###
        .....<.p
        .#......
        ..<.....
        ....<...
        ....S.##
    """),
    ("Parts everywhere", "", """
        ...p.#..
        p.#.v..#
        ..#.##<#
        ..p#...#
        D.....#.
        .>....#.
        ...#..#.
        S.L.....
    """),
    ("Night shift", "", """
        S...##..
        .#......
        .v..pU#.
        ...L.##.
        L..##..#
        p.D#....
        .....##.
        ..#p....
    """),
    ("Harvest moon", "", """
        .p..#..S
        .R....#.
        ..#L..##
        .....U.#
        ..#U.p#.
        #...#.<.
        .#..L..#
        .#.p...#
    """),
]

MOVES = {"up": (0, -1), "right": (1, 0), "down": (0, 1), "left": (-1, 0), "wait": (0, 0)}
FACING = [(0, -1), (1, 0), (0, 1), (-1, 0)]  # up, right, down, left: one step clockwise each
LIGHTS = {
    "^": (0, 1), ">": (1, 1), "v": (2, 1), "<": (3, 1),
    "U": (0, -1), "R": (1, -1), "D": (2, -1), "L": (3, -1),
}


class Board:
    """One map. A state is (x, y, clock, parts still out there); clock runs 0 to 3."""

    def __init__(self, text):
        self.rows = text.split()
        self.width = len(self.rows[0])
        self.height = len(self.rows)
        self.ship = None
        self.bales = []
        self.parts = []
        self.lights = []
        for y, row in enumerate(self.rows):
            if len(row) != self.width:
                raise ValueError("row %d has %d squares, not %d" % (y + 1, len(row), self.width))
            for x, square in enumerate(row):
                if square == "S":
                    self.ship = (x, y)
                elif square == "p":
                    self.parts.append((x, y))
                elif square == "#":
                    self.bales.append((x, y))
                elif square in LIGHTS:
                    self.lights.append((x, y) + LIGHTS[square])
                elif square != ".":
                    raise ValueError("row %d has an unknown square: %s" % (y + 1, square))
        if self.ship is None or not self.parts:
            raise ValueError("a map needs a saucer (S) and at least one part (p)")
        self.start = self.ship + (0, tuple(self.parts))
        # The lights repeat every four turns, so four sets of lit squares cover the whole game.
        self.lit = [self.lit_squares(clock) for clock in range(4)]

    def can_walk(self, x, y):
        inside = 0 <= x < self.width and 0 <= y < self.height
        return inside and self.rows[y][x] in ".pS"

    def beam(self, light, turns):
        """The squares one light covers after this many turns. Anything solid stops it."""
        x, y, facing, spin = light
        dx, dy = FACING[(facing + spin * turns) % 4]
        squares = []
        x, y = x + dx, y + dy
        while self.can_walk(x, y) and (x, y) != self.ship:
            squares.append((x, y))
            x, y = x + dx, y + dy
        return squares

    def lit_squares(self, turns):
        return {square for light in self.lights for square in self.beam(light, turns)}

    def take_turn(self, state, move):
        """Move, let the lights swing, pick up a part. None means something is in the way."""
        x, y, clock, parts = state
        dx, dy = MOVES[move]
        x, y = x + dx, y + dy
        if not self.can_walk(x, y):
            return None
        return (x, y, (clock + 1) % 4, tuple(p for p in parts if p != (x, y)))

    def is_spotted(self, state):
        x, y, clock, parts = state
        return (x, y) in self.lit[clock]

    def is_home(self, state):
        x, y, clock, parts = state
        return not parts and (x, y) == self.ship

    def solve(self, state):
        """The shortest list of moves that gets home from here, or None if nothing does.

        Looks at every state one turn away, then two turns away, and so on, so
        the first way home it meets is also the shortest.
        """
        came_from = {state: None}
        layer = [state]
        while layer:
            next_layer = []
            for here in layer:
                for move in MOVES:
                    there = self.take_turn(here, move)
                    if there is None or there in came_from or self.is_spotted(there):
                        continue
                    came_from[there] = (here, move)
                    if self.is_home(there):
                        moves = []
                        while came_from[there]:
                            there, move = came_from[there]
                            moves.append(move)
                        return moves[::-1]
                    next_layer.append(there)
            layer = next_layer
        return None


class Game:
    """A level being played: the current state plus every earlier one, for undo."""

    def __init__(self, level):
        self.level = level
        self.name, self.tip, text = LEVELS[level]
        self.board = Board(text)
        moves = self.board.solve(self.board.start)
        if moves is None:
            raise ValueError("there is no way to win this map")
        self.best = len(moves)
        self.restart()

    def restart(self):
        self.state = self.board.start
        self.moves = []
        self.past = []

    def status(self):
        if self.board.is_spotted(self.state):
            return "spotted"
        return "home" if self.board.is_home(self.state) else "playing"

    def go(self, move):
        if self.status() != "playing":
            return
        after = self.board.take_turn(self.state, move)
        if after:
            self.past.append(self.state)
            self.moves.append(move)
            self.state = after

    def undo(self):
        if self.past:
            self.state = self.past.pop()
            self.moves.pop()

    def hint(self):
        """The best next move, or None when there is no way home from here."""
        if self.status() != "playing":
            return None
        moves = self.board.solve(self.state)
        return moves[0] if moves else None

    def view(self):
        """Everything the page needs to draw this moment."""
        board, turns = self.board, len(self.moves)
        x, y, clock, parts = self.state
        return {
            "level": self.level,
            "names": [level[0] for level in LEVELS],
            "name": self.name,
            "tip": self.tip,
            "map": "/".join(board.rows),
            "width": board.width,
            "height": board.height,
            "alien": (x, y),
            "ship": board.ship,
            "bales": board.bales,
            "parts": [{"at": p, "found": p not in parts} for p in board.parts],
            "lights": [
                {
                    "at": light[:2],
                    "quarters": light[2] + light[3] * turns,
                    "spin": light[3],
                    "reach": len(board.beam(light, turns)),
                }
                for light in board.lights
            ],
            "next": sorted(board.lit[(clock + 1) % 4]),
            "moves": self.moves,
            "best": self.best,
            "status": self.status(),
        }


game = None


def play(command, value=None):
    """What the page calls: do one thing, then report the whole picture."""
    global game
    if command == "level":
        game = Game(value)
    elif command == "go":
        game.go(value)
    elif command == "undo":
        game.undo()
    elif command == "restart":
        game.restart()
    view = game.view()
    if command == "hint":
        view["hint"] = game.hint() or "none"
    return view


def main():
    for number, (name, tip, text) in enumerate(LEVELS, 1):
        board = Board(text)
        moves = board.solve(board.start)
        result = "%d turns" % len(moves) if moves else "CANNOT BE WON"
        print("%2d  %-20s %s" % (number, name, result))


if __name__ == "__main__":
    main()
