import { Chess } from 'chess.js'
import type { Move } from 'chess.js'
import type { EngineEvaluation, StockfishEngine } from './stockfish'

export const moveQualityLabels = {
  brilliant: { symbol: '!!', label: 'Brilliant move' },
  great: { symbol: '!', label: 'Great move' },
  inaccuracy: { symbol: '?!', label: 'Inaccuracy' },
  mistake: { symbol: '?', label: 'Mistake' },
  blunder: { symbol: '??', label: 'Blunder' },
} as const

export type MoveQuality = keyof typeof moveQualityLabels

export type RatingPosition = {
  best: number
  second?: number
}

const pieceValues = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

function winningChance(centipawns: number, perspective: number) {
  const score = Math.max(-1000, Math.min(1000, centipawns * perspective))
  return 100 / (1 + Math.exp(-0.00368208 * score))
}

function offersMaterial(move: Move) {
  const capturedValue = move.captured ? pieceValues[move.captured] : 0
  if (pieceValues[move.piece] - capturedValue < 2) return false
  return new Chess(move.after)
    .moves({ verbose: true })
    .some((reply) => reply.to === move.to && reply.captured !== undefined)
}

export function rateMove(
  move: Move,
  before: RatingPosition,
  after: RatingPosition,
  previous?: Move,
): MoveQuality | undefined {
  const perspective = move.color === 'w' ? 1 : -1
  const chanceBefore = winningChance(before.best, perspective)
  const chanceAfter = winningChance(after.best, perspective)
  const loss = chanceBefore - chanceAfter

  if (loss >= 30) return 'blunder'
  if (loss >= 20) return 'mistake'
  if (loss >= 10) return 'inaccuracy'
  if (loss > 2) return

  if (chanceBefore < 85 && chanceAfter > 45 && offersMaterial(move)) {
    return 'brilliant'
  }

  const isRecapture = previous?.captured && move.to === previous.to
  if (
    !isRecapture &&
    before.second !== undefined &&
    chanceBefore - winningChance(before.second, perspective) >= 20
  ) {
    return 'great'
  }
}

function whiteScore(score: EngineEvaluation, turn: 'w' | 'b') {
  const centipawns = score.centipawns ?? Math.sign(score.mate ?? 0) * 1000
  return turn === 'w' ? centipawns : -centipawns
}

export async function evaluateForRating(
  engine: StockfishEngine,
  fen: string,
): Promise<RatingPosition | undefined> {
  const position = new Chess(fen)
  const turn = position.turn()
  if (position.isCheckmate()) return { best: turn === 'w' ? -1000 : 1000 }
  if (position.isDraw()) return { best: 0 }

  const result = await engine.analyzePosition(fen, null, 300)
  if (!result.evaluation) return
  return {
    best: whiteScore(result.evaluation, turn),
    second: result.secondEvaluation
      ? whiteScore(result.secondEvaluation, turn)
      : undefined,
  }
}
