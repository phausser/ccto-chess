import { expect, test } from '@playwright/test'
import { Chess } from 'chess.js'

test('shows rounded color-backed CCTO and Stockfish rating tags in the move history', async ({
  page,
}) => {
  const openingFen = '4k3/8/8/8/8/p7/8/1R2K3 w - - 0 1'
  const game = new Chess(openingFen)
  const moves = ['Rb2', 'axb2', 'Kd2', 'b1=Q', 'Ke2'].map((san, index) => ({
    move: game.move(san),
    ccto: index === 0 ? 'optimizations' : undefined,
  }))
  const positions = [openingFen, ...moves.map(({ move }) => move.after)]
  const scores = Object.fromEntries(
    positions.map((fen, index) => [fen, [0, 0, 0, 120, 120, 450][index]]),
  )
  const saved = { fen: game.fen(), moves, humanColor: 'b' }

  await page.addInitScript(
    ({ saved, scores }) => {
      if (!localStorage.getItem('chessbar-web-state')) {
        localStorage.setItem('chessbar-web-state', JSON.stringify(saved))
      }

      class RatingWorker {
        onmessage?: (event: { data: string }) => void
        fen = ''
        lines = 1

        postMessage(command: string) {
          queueMicrotask(() => {
            if (command === 'uci') this.onmessage?.({ data: 'uciok' })
            if (command === 'isready') this.onmessage?.({ data: 'readyok' })
            if (command === 'setoption name MultiPV value 2') this.lines = 2
            if (command.startsWith('position fen '))
              this.fen = command.slice(13)
            if (command.startsWith('go ')) {
              this.onmessage?.({
                data: `info depth 10 multipv 1 score cp ${scores[this.fen] ?? 0}`,
              })
              if (this.lines === 2) {
                this.onmessage?.({
                  data: 'info depth 10 multipv 2 score cp -300',
                })
              }
              this.onmessage?.({ data: 'bestmove a1a2' })
            }
          })
        }

        terminate() {
          this.onmessage = undefined
        }
      }

      window.Worker = RatingWorker as unknown as typeof Worker
    },
    { saved, scores },
  )

  await page.goto('/')
  const tags = page.getByTestId('move-quality-tag')
  const ccto = page.getByTestId('move-ccto-tag')

  await expect(tags).toHaveCount(0)
  await expect(ccto).toHaveCSS('color', 'rgb(0, 0, 0)')
  await expect(ccto).toHaveCSS('background-color', 'rgb(134, 239, 172)')
  await expect(ccto).toHaveCSS('border-radius', '999px')

  const openSettings = page.getByRole('button', { name: 'Open settings' })
  const toggle = page.getByRole('checkbox', { name: 'Move ratings' })
  await openSettings.click()
  await toggle.check()
  await page.getByRole('button', { name: 'Close menu' }).click()

  await expect(tags).toHaveText(['!!', '!', '?!', '?', '??'])
  await expect(tags.first()).toHaveAttribute('title', 'Brilliant move')
  await expect(tags.first()).toHaveCSS('background-color', 'rgb(94, 234, 212)')
  await expect(tags.last()).toHaveCSS('background-color', 'rgb(248, 113, 113)')
  await expect(tags.last()).toHaveCSS('color', 'rgb(0, 0, 0)')
  await expect(tags.last()).toHaveCSS('border-radius', '999px')

  await page.reload()
  await expect(tags).toHaveText(['!!', '!', '?!', '?', '??'])
  await openSettings.click()
  await toggle.uncheck()
  await expect(tags).toHaveCount(0)
  await expect(ccto).toHaveCount(1)
})

test('rates a move allowing immediate checkmate using local Stockfish', async ({
  page,
}) => {
  const game = new Chess()
  const moves = ['f3', 'e5', 'g4', 'Qh4#'].map((san) => ({
    move: game.move(san),
  }))
  const saved = { fen: game.fen(), moves, display: { ratings: true } }
  await page.addInitScript((state) => {
    localStorage.setItem('chessbar-web-state', JSON.stringify(state))
  }, saved)
  await page.goto('/')

  const blunder = page
    .getByRole('button', { name: /g4/ })
    .getByTestId('move-quality-tag')
  await expect(blunder).toHaveText('??', { timeout: 10000 })
})
