import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'

import {
  buildGameReview,
  classifyCentipawnLoss,
  estimatePerformanceElo,
} from './review'

describe('game review', () => {
  it('classifies centipawn loss into review tags', () => {
    expect(classifyCentipawnLoss(5)).toBe('excellent')
    expect(classifyCentipawnLoss(25)).toBe('good')
    expect(classifyCentipawnLoss(60)).toBe('inaccuracy')
    expect(classifyCentipawnLoss(120)).toBe('mistake')
    expect(classifyCentipawnLoss(200)).toBe('blunder')
  })

  it('maps average loss to a bounded performance estimate', () => {
    expect(estimatePerformanceElo(0)).toBe(2300)
    expect(estimatePerformanceElo(1000)).toBe(800)
    expect(estimatePerformanceElo(20)).toBe(2220)
  })

  it('reviews only the selected player moves', () => {
    const game = new Chess()
    const whiteMove = game.move('e4')
    const blackMove = game.move('e5')

    const review = buildGameReview(
      [
        { move: whiteMove, bestMove: 'e2e4', centipawnLoss: 8 },
        { move: blackMove, bestMove: 'e7e5', centipawnLoss: 140 },
      ],
      'w',
    )

    expect(review.moves).toHaveLength(1)
    expect(review.moves[0]).toMatchObject({
      san: 'e4',
      actualMove: 'e2e4',
      bestMove: 'e2e4',
      tag: 'excellent',
    })
    expect(review.averageCentipawnLoss).toBe(8)
  })
})
