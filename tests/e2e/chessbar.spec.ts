import { expect, test } from '@playwright/test'

test('uses ChessBar Web branding and enables all four candidate categories', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page).toHaveTitle('ChessBar Web')
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    'href',
    /icon\.svg$/,
  )
  const all = page.getByRole('button', { name: 'All candidates' })
  const legend = page.getByTestId('ccto-legend')
  const markers = page
    .getByTestId('chessboard')
    .locator('use[class*="marker-dot-ccto-"]')
  await expect(
    page.getByRole('button', {
      name: /^(Checks|Captures|Threats|Optimize) candidates$/,
    }),
  ).toHaveCount(0)
  await expect(legend).toHaveCount(0)
  await all.click()
  await expect(all).toHaveAttribute('aria-pressed', 'true')
  await expect(legend.getByRole('listitem')).toHaveText([
    'Checks',
    'Captures',
    'Threats',
    'Optimize',
  ])
  expect(await markers.count()).toBeGreaterThan(0)
  await all.click()
  await expect(all).toHaveAttribute('aria-pressed', 'false')
  await expect(legend).toHaveCount(0)
  await expect(markers).toHaveCount(0)
})

test('browses past positions and their captured material without changing the saved game', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const before = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2'
    const after = '4k3/8/3P4/8/8/8/8/4K3 b - - 0 2'
    localStorage.setItem(
      'ccto-chess-state',
      JSON.stringify({
        fen: after,
        humanColor: 'b',
        moves: [
          {
            move: {
              before,
              after,
              from: 'e5',
              to: 'd6',
              san: 'exd6',
              color: 'w',
              captured: 'p',
            },
          },
        ],
      }),
    )
  })
  await page.goto('/')
  const board = page.getByTestId('chessboard')
  await expect(board.locator('[data-piece="wp"] use')).toHaveAttribute(
    'href',
    /cburnett-pieces[^#]*#wp$/,
  )
  const captures = page.getByTestId('captured-pieces')
  await expect(captures).toContainText('+1')
  await expect(captures.locator('use')).toHaveAttribute(
    'href',
    /cburnett-pieces[^#]*#bp$/,
  )
  await expect(board.locator('.marker-last-move')).toHaveCount(2)
  await page.getByRole('button', { name: 'Previous move' }).click()
  await expect(
    board.locator('[data-piece="bp"][data-square="d5"]'),
  ).toBeVisible()
  await expect(captures).not.toContainText('+1')
  await expect(
    page.getByRole('button', { name: 'Best move hint' }),
  ).toBeDisabled()
  await page.getByRole('button', { name: 'Back to game' }).click()
  await expect(
    board.locator('[data-piece="wp"][data-square="d6"]'),
  ).toBeVisible()
  await expect(captures).toContainText('+1')
  await page.reload()
  await expect(
    board.locator('[data-piece="wp"][data-square="d6"]'),
  ).toBeVisible()
})

test('shows a Stockfish hint arrow and clears it after a move', async ({
  page,
}) => {
  await page.goto('/')
  const hint = page.getByRole('button', { name: 'Best move hint' })
  const board = page.getByTestId('chessboard')
  await hint.click()
  await expect(hint).toHaveAttribute('aria-pressed', 'true', { timeout: 10000 })
  await expect(board.locator('g.arrow-best-move')).toHaveCount(1)
  await board.locator('rect[data-square="e2"]').click()
  await board.locator('rect[data-square="e4"]').click()
  await expect(board.locator('g.arrow-best-move')).toHaveCount(0)
})

test('persists display settings and sizes the board automatically', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByLabel('Evaluation bar').uncheck()
  await page.getByLabel('Captured pieces').uncheck()
  await page.getByRole('checkbox', { name: 'Move history' }).uncheck()
  await expect(page.getByLabel('Board size')).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('evaluation-bar')).toHaveCount(0)
  await expect(page.getByTestId('captured-pieces')).toHaveCount(0)
  await expect(page.getByTestId('move-list')).toHaveCount(0)
})

test('switches sides and lets Stockfish make the opening move', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch sides' }).click()
  await expect(page.getByTestId('move-list').locator('li button')).toHaveCount(
    1,
    { timeout: 10000 },
  )
  await expect(page.getByTestId('chessboard')).toHaveAttribute(
    'data-orientation',
    'b',
  )
  await expect(page.getByText('Black to move')).toBeVisible()
})

test('copies the displayed FEN', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByRole('button', { name: 'Copy FEN' }).click()
  await expect(page.getByRole('status')).toContainText('FEN copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    ' w KQkq ',
  )
})
