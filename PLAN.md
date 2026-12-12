# Chess CCTO Trainer – Implementation Plan (Vue + Mobile-First)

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
- [x] Legal move highlighting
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

- [ ] Implement full threat rules from SPEC:
  - [x] Unprotected pieces
  - [x] Lower-value attacks higher-value
  - [x] Forks / double attacks
- [ ] Optional simple 1-ply lookahead for strong threats
- [x] Visual distinction if useful

**Goal**: Threats feel tactically relevant.

## Phase 5: CCTO Training Modes

- [ ] Mode selector: Off / Hints / Training
- [ ] Hints mode: easy access to CCT buttons
- [ ] Training mode: light checklist or forced glance before moving (keep it non-annoying on mobile)
- [ ] Training mode: allow displaying all available CCTO candidate positions
      for the current position, with Checks, Captures, Threats, and Optimize
      visually distinguishable

## Phase 6: Mobile-First Polish

- [ ] Bottom sheet for controls and settings
- [ ] Large touch targets
- [ ] Responsive layout (board full width on phone, side panel on desktop)
- [ ] Evaluation bar (optional, compact)
- [ ] Game end handling
- [ ] New Game flow optimized for mobile
- [ ] Performance check on mid-range phones

## Phase 7: Optional Enhancements

- [ ] Simple post-game review
- [ ] PWA (installable, offline)
- [ ] PGN export
- [ ] Board themes
- [ ] Haptic feedback on mobile (optional)

## Recommended Order

1. Phase 0 + 1 (mobile-playable board)
2. Phase 2 (engine)
3. Phase 3 (basic CCT)
4. Phase 4 (better threats)
5. Phase 5 (modes)
6. Phase 6 (mobile polish)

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
