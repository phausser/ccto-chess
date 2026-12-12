import { describe, expect, it } from 'vitest'

import { Chess } from 'chess.js'
import { createInitialGame, getCaptures, getChecks, getThreats } from './game'

describe('createInitialGame', () => {
  it('creates a new game in the standard starting position', () => {
    const game = createInitialGame()

    expect(game.turn()).toBe('w')
    expect(game.fen()).toBe(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    )
  })

  describe('CCT detection', () => {
    it('finds legal checks and captures', () => {
      const game = new Chess('6k1/8/8/8/8/8/4R3/4K3 w - - 0 1')

      expect(getChecks(game).map((move) => move.san)).toContain('Re8+')
      expect(getCaptures(game)).toHaveLength(0)

      const capturePosition = new Chess('6k1/8/8/8/8/3p4/2B5/4K3 w - - 0 1')
      expect(getCaptures(capturePosition).map((move) => move.san)).toContain(
        'Bxd3',
      )
    })

    it('finds a quiet move that attacks an undefended piece', () => {
      const game = new Chess('6k1/8/8/8/8/8/3n4/R3K3 w - - 0 1')

      expect(getThreats(game).map(({ move }) => move.san)).toContain('Ra2')
    })

    it('does not classify ordinary quiet development as a threat', () => {
      const game = createInitialGame()

      expect(getThreats(game)).toHaveLength(0)
    })
  })
})
