# ChessBar Web – Implementation Plan (Vue + Mobile-First)

## Phase 0: Project Setup

- [x] Create Vite + Vue 3 + TypeScript project
- [x] Install dependencies:
  - `chess.js`
  - Board library (e.g. `vue3-chessboard` or `cm-chessboard`)
  - Stockfish WASM solution
  - `pinia`
  - Tailwind CSS
- [x] Configure Tailwind with mobile-first mindset
- [x] Configure semantic Git commit messages using the Conventional Commits format
- [x] Configure the project linter and formatter
- [x] Add a focused test setup and initial test command
- [x] Add GitHub Actions CI for linting, formatting, type-checking, tests, and build
- [x] Add Dependabot configuration for dependency and GitHub Actions updates
- [x] Add automatic GitHub Pages deployment through GitHub Actions
- [x] Add a README with screenshot, short description, usage, build
      instructions, and MIT license information
- [ ] Basic folder structure:
  ```
  src/
    components/
    composables/
    stores/
    lib/
    types/
    App.vue
  ```

## Phase 1: Core Chessboard + chess.js

- [x] Integrate chessboard (touch-friendly)
- [x] Move making (tap or drag)
- [x] Legal move highlighting with centered dots and capture rings
- [x] Promotion handling (mobile dialog)
- [x] Board flip
- [x] Compact move list

**Goal**: A maintainable, continuously validated project foundation and a
playable local chess experience on mobile.

## Phase 2: Stockfish Integration

- [x] Load Stockfish WASM (preferably in a Web Worker)
- [x] UCI communication
- [x] Elo limiting (`UCI_LimitStrength` + `UCI_Elo`)
- [x] Engine plays on its turn
- [x] Elo selector UI with presets (responsive bottom-sheet placement follows in Phase 6)

**Goal**: Play against strength-adjustable Stockfish.

## Phase 3: Basic CCT Detection

- [x] `getChecks()`, `getCaptures()`
- [x] Basic `getThreats()` according to SPEC definition
- [x] Mobile-friendly controls (bottom sheet or floating buttons) for:
  - Show Checks
  - Show Captures
  - Show Threats
- [x] Highlight squares / arrows on the board

**Goal**: User can request CCT highlights.

## Phase 4: Improved Threat Detection

- [x] Implement full threat rules from SPEC:
  - [x] Unprotected pieces
  - [x] Lower-value attacks higher-value
  - [x] Forks / double attacks
- [x] Optional simple 1-ply lookahead for strong threats
- [x] Visual distinction if useful

**Goal**: Threats feel tactically relevant.

## Phase 5: CCTO Toolbar

- [x] Direct CCTO toolbar: easy access to Checks, Captures, Threats, and Optimize
- [x] Keep the complete CCTO candidate view available without a separate
      training mode

## Phase 6: Mobile-First Polish

- [x] Bottom sheet for controls and settings
- [x] Large touch targets
- [x] Responsive layout (board full width on phone, side panel on desktop)
- [x] Evaluation bar (optional, compact)
- [x] Game end handling
- [x] New Game flow optimized for mobile
- [ ] Performance check on mid-range phones

## Phase 7: Fast Mobile Interaction and Persistence

- [x] Decide and document the exact Capture candidate rule: all legal captures
- [x] Move settings into a settings panel:
  - Flip board
  - Play as
  - Engine Elo
- [x] Keep New game, Undo, and Resign visible above the board
- [x] Keep the CCTO toolbar directly below the board:
  - `C` Checks (red)
  - `C` Captures (orange)
  - `T` Threats (yellow)
  - `O` Optimize (green)
- Make each CCTO button independently toggleable.
- [x] Replace the current marker presentation with category-colored dots/circles
      on the relevant destination squares.
- [x] Allow choosing colored circles or movement arrows for CCTO candidates.
- [x] Tag the player's moves in the move list with their detected CCTO category.
- [x] Persist the playable game state in `localStorage`:
  - FEN and move history
  - player side and board orientation
  - engine Elo and marker style
  - restore the saved game safely on reload
- [x] Add Undo:
  - undo the last complete human/engine turn pair
  - restore the matching FEN, move list, and CCTO state
- [x] Add focused unit and GUI tests for each new behavior.

### Phase 7 decisions

- Captures: all legal captures, without filtering by captured-piece value.
- Undo: remove the complete latest human/engine turn pair.
- Storage restore: automatically resume the saved game on load.

## Phase 8: Optional Enhancements

- [x] Simple post-game review:
  - [x] Analyze the player's moves with Stockfish on request
  - [x] Show estimated performance Elo and average centipawn loss
  - [x] Show inaccuracies, mistakes, blunders, and a broad style label
  - [x] Mark the estimate as approximate rather than an official rating
- [x] PWA (installable, offline)
- [x] PGN export
- [x] Board themes, including the supplied custom piece set
- [x] Chibi family piece set (comic caricatures, built with
      `scripts/build-chibi-sprite.mjs`)
- [x] Haptic feedback on mobile (optional)

## Phase 9: ChessBar Web

- [x] Rename and brand the browser app, favicon, and installable PWA.
- [x] Use the Cburnett, GrayCrawford, and Family SVG sets from Tray Chess.
- [x] Adapt the ChessBar popover to a frameless, responsive board and icon layout
      with move history beside the board on larger screens.
- [x] Add captured pieces, material advantage, and read-only move browsing.
- [x] Add rounded move tags and optional ChessBar-style Stockfish move ratings.
- [x] Add a local best-move hint, replace the four CCTO buttons with one toggle,
      and add live side switching. Show all CCTO candidates as colored arrows.
- [x] Size the board automatically to the viewport and add display toggles and
      copy FEN.
- [x] Restore existing saved games and settings under the new app name.

## Recommended Order

1. Phase 0 + 1 (mobile-playable board)
2. Phase 2 (engine)
3. Phase 3 (basic CCT)
4. Phase 4 (better threats)
5. Phase 5 (modes)
6. Phase 6 (mobile polish)
7. Phase 7 (fast mobile interaction and persistence)

## Key Technical Notes

- Prioritize touch interaction and bottom-sheet UI from the start.
- Keep engine in a Web Worker.
- Use FEN as source of truth.
- Test threat detection on real positions from games.
- Test Elo feeling on actual device.

## Deliverables

- Working mobile-first Vue app
- README with setup
- Short note on how Threats are calculated
