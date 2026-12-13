import { expect, test } from '@playwright/test'

test('removes legal move markers when move selection is canceled', async ({
  page,
}) => {
  await page.goto('/')

  const board = page.getByTestId('chessboard')
  const legalMoveMarkers = board.locator('g.markers use.marker-dot')

  await board.locator('rect[data-square="e2"]').click()
  await expect(legalMoveMarkers).toHaveCount(2)

  await board.locator('rect[data-square="e2"]').click()
  await expect(legalMoveMarkers).toHaveCount(0)
})

test('shows Optimize without a training mode', async ({ page }) => {
  await page.goto('/')

  await expect(
    page.getByRole('button', { name: 'Optimize candidates' }),
  ).toBeVisible()
  await expect(page.getByText('Before you move')).toHaveCount(0)
})

test('shows a compact position evaluation bar', async ({ page }) => {
  await page.goto('/')

  await expect(
    page.getByRole('progressbar', { name: 'Position evaluation' }),
  ).toBeVisible()
  await expect(page.getByText('Eval', { exact: true })).toHaveCount(0)
  await expect(page.getByTestId('evaluation-track')).toHaveCSS(
    'background-color',
    'rgb(0, 0, 0)',
  )
  await expect(page.getByTestId('evaluation-fill')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  )
})

test('marks Optimize candidates with green circles', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('button', { name: 'Optimize candidates' }).click()

  const markers = page
    .getByTestId('chessboard')
    .locator('use.marker-dot-ccto-optimizations')
  expect(await markers.count()).toBeGreaterThan(0)
})

test('switches CCTO candidates from circles to movement arrows', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByLabel('Candidate display').selectOption('arrows')
  await page
    .getByTestId('controls-panel')
    .getByRole('button', { name: 'Close menu' })
    .click()
  await page.getByRole('button', { name: 'Optimize candidates' }).click()

  const arrows = page
    .getByTestId('chessboard')
    .locator('g.arrow[class*="arrow-ccto-"]')
  expect(await arrows.count()).toBeGreaterThan(0)
  const arrowHeads = arrows.locator('.arrow-head use')
  expect(await arrowHeads.count()).toBeGreaterThan(0)
  await expect(arrowHeads.first()).toHaveAttribute(
    'href',
    /ccto-arrows\.svg#arrowDefault/,
  )
  await expect(arrowHeads.first()).toHaveCSS('fill', 'rgb(34, 197, 94)')
})

test('toggles CCTO categories independently', async ({ page }) => {
  await page.goto('/')
  const checks = page.getByRole('button', { name: 'Checks candidates' })
  const optimize = page.getByRole('button', { name: 'Optimize candidates' })

  await checks.click()
  await optimize.click()
  await expect(checks).toHaveAttribute('aria-pressed', 'true')
  await expect(optimize).toHaveAttribute('aria-pressed', 'true')

  await checks.click()
  await expect(checks).toHaveAttribute('aria-pressed', 'false')
  await expect(optimize).toHaveAttribute('aria-pressed', 'true')
})

test('fills the active CCTO button with its category color', async ({
  page,
}) => {
  await page.goto('/')
  const checks = page.getByRole('button', { name: 'Checks candidates' })
  await checks.click()
  await expect(checks).toHaveAttribute('aria-pressed', 'true')
  await expect(checks).toHaveClass(/bg-red-500/)
})

test('tags the player move with its CCTO category', async ({ page }) => {
  await page.goto('/')
  const board = page.getByTestId('chessboard')

  await board.locator('rect[data-square="b1"]').click()
  await board.locator('rect[data-square="c3"]').click()

  await page.getByRole('button', { name: 'Open settings' }).click()
  await expect(page.getByTestId('move-ccto-tag')).toHaveAttribute(
    'title',
    'Optimize',
  )
})

test('shows moves and their CCTO tags below the board toolbar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const board = page.getByTestId('chessboard')

  await board.locator('rect[data-square="b1"]').click()
  await board.locator('rect[data-square="c3"]').click()

  const toolbar = page.getByTestId('ccto-toolbar')
  const gameInfo = page.getByTestId('game-info')

  await expect(gameInfo).toContainText('Nc3')
  await expect(gameInfo).toContainText('Optimize')
  expect((await gameInfo.boundingBox())!.y).toBeGreaterThan(
    (await toolbar.boundingBox())!.y,
  )
})

test('shows moves beside the board on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 844 })
  await page.goto('/')

  const board = await page.getByTestId('chessboard').boundingBox()
  const gameInfo = await page.getByTestId('game-info').boundingBox()
  const layout = await page.getByTestId('desktop-game-layout').boundingBox()

  expect(board).not.toBeNull()
  expect(gameInfo).not.toBeNull()
  expect(layout).not.toBeNull()
  expect(gameInfo!.x).toBeGreaterThan(board!.x + board!.width)
  expect(gameInfo!.y).toBe(layout!.y)
  expect(gameInfo!.y + gameInfo!.height).toBe(layout!.y + layout!.height)
  await expect(page.getByTestId('move-list')).toHaveCSS('max-height', 'none')
  await expect(page.getByTestId('move-list')).toHaveCSS('overflow', 'visible')
})

test('allows a pawn to promote to another piece', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'ccto-chess-state',
      JSON.stringify({
        fen: '7k/P7/8/8/8/8/8/7K w - - 0 1',
        moves: [],
        orientation: 'w',
        humanColor: 'w',
        elo: 1400,
        cctoMode: 'hints',
        markerStyle: 'circles',
        resigned: false,
        undoStack: [],
      }),
    )
  })
  await page.goto('/')
  const board = page.getByTestId('chessboard')

  await board.locator('rect[data-square="a7"]').click()
  await board.locator('rect[data-square="a8"]').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.locator('g.promotion-dialog-button-group[data-piece="wq"]').click()

  await expect(page.getByTestId('move-list')).toContainText('a8=Q+')
})

test('allows an en passant capture', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'ccto-chess-state',
      JSON.stringify({
        fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2',
        moves: [],
        orientation: 'w',
        humanColor: 'w',
        elo: 1400,
        cctoMode: 'hints',
        markerStyle: 'circles',
        resigned: false,
        undoStack: [],
      }),
    )
  })
  await page.goto('/')
  const board = page.getByTestId('chessboard')

  await board.locator('rect[data-square="e5"]').click()
  await board.locator('rect[data-square="d6"]').click()

  await expect(page.getByTestId('move-list')).toContainText('exd6')
  await expect(
    board.locator('g[data-piece="wp"][data-square="d6"]'),
  ).toBeVisible()
  await expect(
    board.locator('g[data-piece="bp"][data-square="d5"]'),
  ).toHaveCount(0)
})
