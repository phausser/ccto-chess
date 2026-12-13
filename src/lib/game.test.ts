import { describe, expect, it } from 'vitest'

import { Chess } from 'chess.js'
import {
  createInitialGame,
  getCaptures,
  getChecks,
  getOptimizations,
  getThreats,
} from './game'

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

      expect(getThreats(game)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            move: expect.objectContaining({ san: 'Ra2' }),
            reasons: expect.arrayContaining(['unprotected-piece']),
          }),
        ]),
      )
    })

    it('finds a quiet lower-value attack against a higher-value piece', () => {
      const game = new Chess('6k1/3r4/8/4P3/8/8/8/4K3 w - - 0 1')

      expect(getThreats(game)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            move: expect.objectContaining({ san: 'e6' }),
            reasons: expect.arrayContaining(['higher-value-piece']),
          }),
        ]),
      )
    })

    it('finds a fork that attacks two valuable pieces', () => {
      const game = new Chess('6k1/1r1q4/8/8/8/1N6/8/4K3 w - - 0 1')

      expect(getThreats(game)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            move: expect.objectContaining({ san: 'Nc5' }),
            targets: expect.arrayContaining(['b7', 'd7']),
            reasons: expect.arrayContaining(['fork']),
          }),
        ]),
      )
    })

    it('does not treat a protected piece as an undefended threat', () => {
      const game = new Chess('6k1/8/8/8/8/2p5/3n4/R3K3 w - - 0 1')

      expect(getThreats(game).some(({ move }) => move.san === 'Ra2')).toBe(
        false,
      )
    })

    it('does not classify ordinary quiet development as a threat', () => {
      const game = createInitialGame()

      expect(getThreats(game)).toHaveLength(0)
    })

    it('can find a forced next-move threat with lookahead enabled', () => {
      const game = new Chess('7k/8/8/3p4/3N4/8/4P3/4K3 w - - 0 1')

      expect(getThreats(game, { includeLookahead: true })).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            move: expect.objectContaining({ san: 'e3' }),
            reasons: expect.arrayContaining(['next-move-threat']),
            targets: expect.arrayContaining(['d5']),
          }),
        ]),
      )
    })

    it('does not classify a checking move as a threat', () => {
      const game = new Chess('6k1/8/8/8/8/8/4R3/4K3 w - - 0 1')

      expect(getThreats(game).some(({ move }) => move.san === 'Re8+')).toBe(
        false,
      )
    })

    it('finds a quiet move that improves a poorly placed piece', () => {
      const game = new Chess('6k1/8/8/8/8/8/8/1N2K3 w - - 0 1')

      expect(getOptimizations(game)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            move: expect.objectContaining({ san: 'Nc3' }),
            reasons: expect.arrayContaining(['improves-mobility']),
          }),
        ]),
      )
    })

    it('finds a move that gets an attacked piece out of danger', () => {
      const game = new Chess('6k1/8/8/8/8/8/r7/R3K3 w - - 0 1')

      expect(getOptimizations(game)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            move: expect.objectContaining({ san: 'Rb1' }),
            reasons: expect.arrayContaining(['escapes-attack']),
          }),
        ]),
      )
    })
  })

  describe('standard pawn rules', () => {
    it('supports promotion to another piece', () => {
      const game = new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1')

      const move = game.move({
        from: 'a7',
        to: 'a8',
        promotion: 'q',
      })

      expect(move.san).toBe('a8=Q+')
      expect(game.get('a8')).toEqual({ type: 'q', color: 'w' })
    })

    it('supports en passant captures', () => {
      const game = new Chess('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2')

      const move = game.move({ from: 'e5', to: 'd6' })

      expect(move.san).toBe('exd6')
      expect(game.get('d6')).toEqual({ type: 'p', color: 'w' })
      expect(game.get('d5')).toBeUndefined()
    })
  })
})
