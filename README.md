# CCTO Chess Trainer

Mobile-first chess training against a strength-adjustable Stockfish engine,
with an interactive CCTO assistant for:

- **Checks**
- **Captures**
- **Threats**
- **Optimize**

The project now includes a playable local chessboard backed by chess.js.

## Screenshot

![CCTO Chess Trainer concept preview](docs/screenshot.svg)

## Usage

The planned application lets you:

1. Start a game as White or Black.
2. Choose the opponent strength.
3. Play on a touch-friendly chessboard.
4. Request CCTO hints or use the training mode.
5. Review the result when the game ends.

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
npm run test
```

The current board supports legal move validation, move highlighting, promotion,
board flipping, and a compact move list. Stockfish and CCTO analysis are
planned for the following phases.

## License

This project is licensed under the [MIT License](LICENSE).
