import { Chess } from 'chess.js'
import type { Move, Square } from 'chess.js'

export function createInitialGame(): Chess {
  return new Chess()
}

export type Threat = {
  move: Move
  targets: Square[]
  reasons: ThreatReason[]
}

export type ThreatReason =
  'unprotected-piece' | 'higher-value-piece' | 'fork' | 'next-move-threat'

export type ThreatOptions = {
  includeLookahead?: boolean
}

export type Optimization = {
  move: Move
  reasons: OptimizationReason[]
}

export type OptimizationReason = 'improves-mobility' | 'escapes-attack'

const PIECE_VALUES = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
} as const

function legalMoves(game: Chess): Move[] {
  return game.moves({ verbose: true })
}

function positionAfterMove(move: Move): Chess {
  return new Chess(move.after)
}

function positionForColor(game: Chess, color: 'w' | 'b'): Chess {
  const fen = game.fen().split(' ')
  fen[1] = color
  fen[3] = '-'
  return new Chess(fen.join(' '))
}

function attacksSquare(position: Chess, square: Square, color: 'w' | 'b') {
  return positionForColor(position, color)
    .moves({ verbose: true })
    .some((move) => move.to === square && move.isCapture())
}

function pieceMobility(position: Chess, square: Square, color: 'w' | 'b') {
  return positionForColor(position, color).moves({
    square,
    verbose: true,
  }).length
}

function attackedSquaresByMovedPiece(position: Chess, move: Move): Move[] {
  return positionForColor(position, move.color)
    .moves({ square: move.to, verbose: true })
    .filter((candidate) => candidate.captured !== undefined)
}

function isProtected(position: Chess, square: Square, color: 'w' | 'b') {
  const attackablePosition = new Chess(position.fen())
  attackablePosition.remove(square)
  attackablePosition.put(
    {
      type: 'n',
      color: color === 'w' ? 'b' : 'w',
    },
    square,
  )
  const defenderPosition = positionForColor(attackablePosition, color)
  return defenderPosition
    .moves({ verbose: true })
    .some(
      (candidate) =>
        candidate.to === square && candidate.captured !== undefined,
    )
}

export function getChecks(game: Chess): Move[] {
  return legalMoves(game).filter((move) => positionAfterMove(move).isCheck())
}

export function getCaptures(game: Chess): Move[] {
  return legalMoves(game).filter((move) => move.isCapture())
}

function getDirectThreats(game: Chess): Threat[] {
  const threats: Threat[] = []

  for (const move of legalMoves(game)) {
    if (move.isCapture()) continue

    const position = positionAfterMove(move)
    if (position.isCheck()) continue
    const attackedPieces = attackedSquaresByMovedPiece(position, move)
      .map((attack) => ({
        square: attack.to,
        piece: position.get(attack.to),
      }))
      .filter(
        (
          attack,
        ): attack is {
          square: Square
          piece: NonNullable<ReturnType<Chess['get']>>
        } => attack.piece !== undefined && attack.piece.type !== 'k',
      )

    const valuableTargets = attackedPieces.filter(
      ({ piece }) => PIECE_VALUES[piece.type] >= PIECE_VALUES.p,
    )
    const forkTargets = valuableTargets.filter(
      ({ piece }) => PIECE_VALUES[piece.type] >= 3,
    )
    const createsFork = forkTargets.length >= 2
    const attacksHigherValue = valuableTargets.some(
      ({ piece }) => PIECE_VALUES[move.piece] < PIECE_VALUES[piece.type],
    )
    const attacksUnprotected = valuableTargets.some(
      ({ square }) =>
        !isProtected(position, square, move.color === 'w' ? 'b' : 'w'),
    )

    const reasons: ThreatReason[] = []
    if (attacksUnprotected) reasons.push('unprotected-piece')
    if (attacksHigherValue) reasons.push('higher-value-piece')
    if (createsFork) reasons.push('fork')

    if (reasons.length > 0) {
      threats.push({
        move,
        targets: valuableTargets.map(({ square }) => square),
        reasons,
      })
    }
  }

  return threats
}

function commonTargets(threatsByReply: Threat[][]): Square[] {
  if (threatsByReply.length === 0) return []

  const [firstReplyThreats, ...remainingReplies] = threatsByReply
  const targets = new Set(firstReplyThreats.flatMap((threat) => threat.targets))

  for (const replyThreats of remainingReplies) {
    const replyTargets = new Set(
      replyThreats.flatMap((threat) => threat.targets),
    )
    for (const target of targets) {
      if (!replyTargets.has(target)) targets.delete(target)
    }
  }

  return [...targets]
}

function getLookaheadThreats(game: Chess, directThreats: Threat[]): Threat[] {
  const directMoves = new Set(
    directThreats.map(({ move }) => `${move.from}-${move.to}`),
  )
  const threats: Threat[] = []

  for (const move of legalMoves(game)) {
    if (move.isCapture() || directMoves.has(`${move.from}-${move.to}`)) continue

    const position = positionAfterMove(move)
    if (position.isCheck() || position.isGameOver()) continue

    const replies = legalMoves(position)
    if (replies.length === 0) continue

    const threatsAfterReplies = replies.map((reply) =>
      getDirectThreats(positionAfterMove(reply)),
    )
    const targets = commonTargets(threatsAfterReplies)
    if (targets.length === 0) continue

    threats.push({
      move,
      targets,
      reasons: ['next-move-threat'],
    })
  }

  return threats
}

export function getThreats(game: Chess, options: ThreatOptions = {}): Threat[] {
  const directThreats = getDirectThreats(game)
  if (!options.includeLookahead) return directThreats

  return [...directThreats, ...getLookaheadThreats(game, directThreats)]
}

export function getOptimizations(game: Chess): Optimization[] {
  const optimizations: Optimization[] = []

  for (const move of legalMoves(game)) {
    if (move.isCapture() || move.piece === 'p' || move.piece === 'k') continue

    const piece = game.get(move.from)
    if (!piece) continue

    const position = positionAfterMove(move)
    if (position.isCheck()) continue

    const beforeMobility = pieceMobility(game, move.from, move.color)
    const afterMobility = pieceMobility(position, move.to, move.color)
    const improvesMobility = afterMobility >= beforeMobility + 2
    const escapesAttack = attacksSquare(
      game,
      move.from,
      move.color === 'w' ? 'b' : 'w',
    )

    const reasons: OptimizationReason[] = []
    if (improvesMobility) reasons.push('improves-mobility')
    if (escapesAttack) reasons.push('escapes-attack')

    if (reasons.length > 0) {
      optimizations.push({ move, reasons })
    }
  }

  return optimizations
}
