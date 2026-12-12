import { describe, expect, it } from 'vitest'

import { createInitialGame } from './game'

describe('createInitialGame', () => {
  it('creates a new game in the standard starting position', () => {
    const game = createInitialGame()

    expect(game.turn()).toBe('w')
    expect(game.fen()).toBe(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    )
  })
})
