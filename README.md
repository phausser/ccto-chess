# ChessBar Web

Mobile-first chess training against a strength-adjustable Stockfish engine,
with an interactive CCTO assistant for:

- **Checks**
- **Captures**
- **Threats**
- **Optimize**

ChessBar Web adapts the compact ChessBar layout for the browser. The board,
evaluation strip, captured pieces, and icon toolbar share one column. The
move history sits beside it on wider screens and below the board on phones. Stockfish and CCTO analysis run locally.

## Screenshot

![ChessBar Web desktop view](docs/screenshot-current.png)

## Usage

- Start a game as White or Black and select an opponent Elo in Settings.
- Use the CCTO button in the action bar to toggle colored arrows for all four
  categories.
  Use the lightbulb for the strongest move according to local Stockfish.
- Browse previous positions from the move history and return to the live game
  to continue playing. Enable Move ratings in Settings to annotate moves
  with `!!`, `!`, `?!`, `?`, or `??` using local Stockfish.
- Switch sides during a game or undo the latest complete player/engine turn.
- Choose Cburnett, GrayCrawford, or Family pieces and customize the board theme,
  haptics, and which details are shown. The board
  sizes itself to the available viewport.
  Copy the displayed FEN or download the game as PGN from Settings.
- Request a local post-game review for an approximate performance Elo and
  move-quality statistics.

The production build includes a PWA manifest and network-first service worker
for installability and offline use after the first load.

## Development

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

## Build

Create a production build:

```bash
npm run build
```

Run the validation commands:

```bash
npm run lint
npm run format:check
npm run type-check
npm run test:run
npm run test:e2e
```

The chess position is kept as FEN state in the Vue app. Engine communication
is isolated in a Stockfish worker, while chess and CCTO rules are covered by
focused unit tests and the mobile UI is covered by Playwright tests.

Threat candidates are quiet legal moves that attack an unprotected piece,
attack a higher-value piece with a lower-value piece, or create a fork.
Optimize candidates improve a non-pawn piece's mobility or move an attacked
piece to safety.

## License

This project is licensed under the [MIT License](LICENSE). See the
[artwork license notices](public/THIRD_PARTY_LICENSES.txt) for the piece sets.
