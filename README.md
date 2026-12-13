# CCTO Chess Trainer

Mobile-first chess training against a strength-adjustable Stockfish engine,
with an interactive CCTO assistant for:

- **Checks**
- **Captures**
- **Threats**
- **Optimize**

The app runs fully client-side and currently includes Stockfish, CCTO
candidate detection, responsive board controls, and a settings panel.

## Screenshot

![CCTO Chess Trainer desktop view](docs/screenshot-current.png)

## Usage

The application lets you:

1. Start a game as White or Black.
2. Choose the opponent strength from 1200 to 2200+ Elo.
3. Play on a touch-friendly chessboard against Stockfish.
4. Request Checks, Captures, Threats, or Optimize candidates.
5. Use the CCTO toolbar to practice the CCTO scan.
6. Resign or start a new game after checkmate, a draw, or resignation.
7. Request a post-game review with an approximate performance Elo and
   move-quality statistics.
8. Export the current game as PGN, choose board and piece themes, and enable
   optional haptic feedback.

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

This project is licensed under the [MIT License](LICENSE).
