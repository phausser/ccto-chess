# Chess CCTO Trainer – Specification

## Overview

A mobile-first web-based chess application that allows the user to play against a strength-adjustable Stockfish engine while providing an interactive CCTO (Checks, Captures, Threats, Optimize) assistant. The app helps the user systematically practice the CCTO thinking process during real games against a computer.

## Goals

- Play chess against Stockfish with adjustable Elo (approx. 1320–3190).
- Interactive chessboard with legal move highlighting.
- CCTO helper that can highlight or list Checks, Captures, Threats, and
  Optimize candidates.
- **Mobile-first** UI (excellent on phone, still good on tablet/desktop).
- Optional light game review after the game.

## Target Users

Chess players (approx. 800–2000 Elo) who want to train the CCTO thinking habit, primarily on mobile.

## Tech Stack

- **Frontend**: Vue 3 + TypeScript + Composition API
- **Chess logic**: chess.js
- **Board**: vue3-chessboard or cm-chessboard (or custom with chess.js)
- **Engine**: Stockfish (WASM)
- **Styling**: Tailwind CSS (mobile-first)
- **Build**: Vite
- **State management**: Pinia (recommended) or simple composables

## Functional Requirements

### 1. Game Setup

- Start a new game (White or Black).
- Choose opponent Elo (slider or presets: 1200, 1400, 1600, 1800, 2000, 2200+).
- Simple or no clock in v1.

### 2. Chessboard

- Touch-friendly (large enough pieces, easy drag or tap-to-move).
- Highlight legal moves.
- Show last move.
- Promotion dialog (mobile-friendly).
- Flip board button.

### 3. CCTO Assistant

The v1 UI keeps CCTO hints directly available in the toolbar below the board:
“Checks”, “Captures”, “Threats”, and “Optimize” highlight relevant
moves/pieces. A separate training mode is not exposed.

Captures include all legal captures in the current position. They are not
filtered by the value of the captured piece; tactical value remains part of
the player's evaluation.

#### Threat Definition

A **Threat** is a quiet move (not a check and not a capture) that meets at least one of the following:

1. Attacks an **unprotected** enemy piece.
2. Attacks a **higher-value** piece with a lower-value piece (e.g. pawn attacks knight/bishop).
3. Creates a **double attack / fork** (the moved piece attacks two or more valuable targets).
4. (Optional, advanced) Sets up a strong forced threat on the next move (simple 1-ply lookahead).

Threats should feel tactically meaningful, not just “any quiet developing move”.

The user can request a complete view of all available CCTO candidate moves for
the current position. Checks, captures, threats, and optimization candidates
are distinguishable on the board and in the controls, so the user can inspect
the full CCTO scan before choosing a move.

**Optimize** candidates primarily improve a poorly placed own piece. In v1,
this means a quiet move by a non-pawn piece that either significantly increases
that piece's legal mobility or moves an attacked piece to a safer square.

### 4. Engine Integration

- Stockfish with `UCI_LimitStrength` + `UCI_Elo`.
- Engine thinks on its turn (depth or short movetime).
- Optional small evaluation display.

### 5. Game Flow

1. User makes a move.
2. (Optional) CCTO hint scan.
3. Engine calculates and plays.
4. Repeat until game ends.
5. User can resign, or the game ends by checkmate or draw.
6. After game: result and a new-game action are shown.
7. After game: the user can request a simple local review with an approximate
   performance Elo, average centipawn loss, mistake counts, and a broad
   tactical/positional style label. The estimate is not an official rating.

### 6. UI Layout (Mobile-First)

- **Primary**: Full-screen board on mobile.
- Directly below the board, show a compact CCTO toolbar:
  - `C` Checks (red)
  - `C` Captures (orange)
  - `T` Threats (yellow)
  - `O` Optimize (green)
- Each CCTO button toggles independently so multiple categories can be shown at
  once.
- Show category-colored dots/circles on matching destination squares: red for
  Checks, orange for Captures, yellow for Threats, and green for Optimize.
- Let the user choose between small colored destination circles and colored
  movement arrows in the menu.
- After each player move, show its CCTO category as a colored tag in the move
  list when it matches a category.
- Put settings in a settings panel:
  - Flip board
  - Elo selector
- Keep New Game, Undo, and Resign as visible actions above the board.
- Keep the move list compact beside the board on larger screens and below the
  toolbar on smaller screens.
- On larger screens: board + side panel.
- Large touch targets.
- Minimal chrome while playing.

## Non-Functional Requirements

- **Mobile-first** and fully usable with one hand where possible.
- Fast move validation and highlighting.
- Engine strength roughly matches selected Elo.
- Fully client-side (no backend).
- Works well offline after first load.
- Provide optional PWA installation support with a network-first offline
  fallback.
- Persist the current game and relevant settings in local storage and restore
  them automatically on reload.
- Allow PGN export, board color themes, the supplied custom piece set, the
  chibi family piece set, and optional haptic feedback on supported mobile
  devices.
- Undo restores the previous complete player/engine turn pair.

## Out of Scope (v1)

- Online multiplayer
- Opening books
- Deep post-game analysis with many arrows
- Native mobile apps
- User accounts

## Success Criteria

- Smooth play against adjustable-strength Stockfish on a phone.
- User can request highlighting of Checks, Captures, and Threats.
- Threats are useful (not random quiet moves).
- UI feels native and comfortable on mobile.
