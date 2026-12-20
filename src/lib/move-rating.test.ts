import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { rateMove } from './move-rating'

describe('rateMove', () => {
  it('rates point losses from the moving side’s perspective', () => {
    const position = new Chess()
    position.move('e4')
    const move = position.move('e5')
    expect(rateMove(move, { best: 0 }, { best: 120 })).toBe('inaccuracy')
    expect(rateMove(move, { best: 0 }, { best: 250 })).toBe('mistake')
    expect(rateMove(move, { best: 0 }, { best: 450 })).toBe('blunder')
  })

  it('leaves normal moves and obvious recaptures unmarked', () => {
    const game = new Chess()
    const move = game.move('e4')
    expect(
      rateMove(move, { best: 0, second: -10 }, { best: 0 }),
    ).toBeUndefined()
    expect(rateMove(move, { best: 0, second: -350 }, { best: 0 })).toBe('great')

    const capturePosition = new Chess('4k3/8/2p5/3p4/4P3/8/8/4K3 w - - 0 1')
    const capture = capturePosition.move('exd5')
    const recapture = capturePosition.move('cxd5')
    expect(
      rateMove(recapture, { best: 0, second: 350 }, { best: 0 }, capture),
    ).toBeUndefined()
  })
})
