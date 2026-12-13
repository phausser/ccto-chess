import type { Move } from 'chess.js'

export type ReviewTag =
  'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

export type ReviewStyle = 'Tactical' | 'Positional' | 'Balanced'

export type ReviewMove = {
  san: string
  actualMove: string
  bestMove: string
  centipawnLoss: number
  tag: ReviewTag
}

export type GameReview = {
  moves: ReviewMove[]
  averageCentipawnLoss: number
  estimatedElo: number
  style: ReviewStyle
  inaccuracies: number
  mistakes: number
  blunders: number
}

export type ReviewMoveInput = {
  move: Move
  bestMove: string
  centipawnLoss: number
}

export function classifyCentipawnLoss(centipawnLoss: number): ReviewTag {
  if (centipawnLoss <= 10) return 'excellent'
  if (centipawnLoss <= 30) return 'good'
  if (centipawnLoss <= 80) return 'inaccuracy'
  if (centipawnLoss <= 150) return 'mistake'
  return 'blunder'
}

export function estimatePerformanceElo(averageCentipawnLoss: number): number {
  return Math.max(
    800,
    Math.min(2400, Math.round(2300 - averageCentipawnLoss * 4)),
  )
}

function moveNotation(move: Move): string {
  return `${move.from}${move.to}${move.promotion ?? ''}`
}

export function buildGameReview(
  inputs: ReviewMoveInput[],
  humanColor: 'w' | 'b',
): GameReview {
  const moves = inputs
    .filter(({ move }) => move.color === humanColor)
    .map(({ move, bestMove, centipawnLoss }) => ({
      san: move.san,
      actualMove: moveNotation(move),
      bestMove,
      centipawnLoss: Math.max(0, Math.round(centipawnLoss)),
      tag: classifyCentipawnLoss(centipawnLoss),
    }))
  const averageCentipawnLoss =
    moves.length === 0
      ? 0
      : moves.reduce((total, move) => total + move.centipawnLoss, 0) /
        moves.length
  const cctoCounts = inputs
    .filter(({ move }) => move.color === humanColor)
    .reduce(
      (counts, { move }) => {
        if (move.san.includes('+') || move.isCapture()) counts.tactical += 1
        if (move.piece !== 'p' && !move.isCapture()) counts.positional += 1
        return counts
      },
      { tactical: 0, positional: 0 },
    )
  const style =
    cctoCounts.tactical > cctoCounts.positional * 1.5
      ? 'Tactical'
      : cctoCounts.positional > cctoCounts.tactical * 1.5
        ? 'Positional'
        : 'Balanced'

  return {
    moves,
    averageCentipawnLoss: Math.round(averageCentipawnLoss),
    estimatedElo: estimatePerformanceElo(averageCentipawnLoss),
    style,
    inaccuracies: moves.filter((move) => move.tag === 'inaccuracy').length,
    mistakes: moves.filter((move) => move.tag === 'mistake').length,
    blunders: moves.filter((move) => move.tag === 'blunder').length,
  }
}
