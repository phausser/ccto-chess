# CCTO Chess Trainer

## Project overview

This project is a mobile-first web application for practicing the CCTO chess
thinking process:

- Checks
- Captures
- Threats
- Optimize

The application will let users play against a strength-adjustable Stockfish
engine and request interactive CCT highlights during a game.

## Source of truth

Before making implementation decisions, read:

- `SPEC.md` for the product requirements and behavior
- `PLAN.md` for the planned implementation phases

Keep the implementation aligned with both documents. If a requirement or
technical decision changes, update the relevant document in the same change.

## Planned technology

- Vue 3
- TypeScript
- Composition API
- Vite
- `chess.js`
- Stockfish compiled to WebAssembly, preferably in a Web Worker
- Tailwind CSS
- Pinia or composables for state management

## Product and UX priorities

- Mobile-first design and touch-friendly interactions
- Large touch targets and a usable one-handed layout where possible
- Responsive behavior: full-width board on phones, side panel on larger screens
- Keep the playing experience uncluttered
- Prefer a bottom sheet or collapsible panel for controls on mobile
- Use FEN as the source of truth for the current chess position

## CCTO behavior

The assistant must distinguish between:

- Checks: legal moves that give check
- Captures: legal moves that capture an enemy piece
- Threats: quiet moves that attack an unprotected piece, attack a
  higher-value piece with a lower-value piece, or create a meaningful
  double attack/fork
- Training mode should be able to show the complete set of available CCTO
  candidate moves for the current position, with each category distinguishable.

Do not classify every quiet developing move as a threat. Threat detection
should remain tactically meaningful and should be tested with concrete
positions.

## Development guidelines

- Preserve type safety and use existing project patterns.
- Use Conventional Commits for all Git commit messages
  (`type(scope): description`, with the scope optional).
- Keep engine communication isolated from the UI and run it in a Web Worker
  when Stockfish is integrated.
- Prefer focused, testable helpers for chess and threat-detection logic.
- Add an automated test immediately for every new GUI feature and GUI bug fix
  so the changed behavior is directly verified.
- Add focused tests for new chess behavior and edge cases.
- Do not add a backend, online multiplayer, accounts, or other v1
  out-of-scope functionality without updating `SPEC.md`.
- Keep changes surgical and avoid unrelated refactors.

## Current status

The repository contains the Vite/Vue/TypeScript foundation and a playable local
chessboard backed by chess.js. The next planned step is Stockfish integration.
