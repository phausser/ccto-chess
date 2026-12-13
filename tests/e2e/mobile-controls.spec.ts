import { expect, test } from '@playwright/test'

test('opens settings and keeps the CCTO toolbar below the board', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  const menuButton = page.getByRole('button', { name: 'Open settings' })
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false')
  await menuButton.click()

  await expect(
    page.getByTestId('controls-panel').getByRole('button', {
      name: 'Close menu',
    }),
  ).toBeVisible()
  await expect(page.getByLabel('CCTO mode')).toHaveCount(0)
  await expect(
    page.getByTestId('controls-panel').getByText('White to move'),
  ).toHaveCount(0)
  await expect(page.getByTestId('move-list')).toHaveCount(1)
  await expect(
    page.getByRole('button', { name: 'Checks candidates' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Captures candidates' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Threats candidates' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Optimize candidates' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'All candidates' }),
  ).toHaveCount(0)
})

test('prevents browser zoom on mobile and keeps pieces stable after reload', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    'content',
    /user-scalable=no/,
  )
  await expect(page.getByTestId('chessboard')).toHaveAttribute(
    'aria-busy',
    'false',
  )
  await expect(
    page.getByTestId('chessboard').locator('[data-piece]'),
  ).toHaveCount(32)

  await page.reload()
  await expect(page.getByTestId('chessboard')).toHaveAttribute(
    'aria-busy',
    'false',
  )
  await expect(
    page.getByTestId('chessboard').locator('[data-piece]'),
  ).toHaveCount(32)
})

test('confirms resignation before ending the game', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await page.getByRole('button', { name: 'Resign' }).click()
  await expect(page.getByTestId('confirmation-dialog')).toContainText(
    'Resign the game?',
  )
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByTestId('confirmation-dialog')).toHaveCount(0)

  await page.getByRole('button', { name: 'Resign' }).click()
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByTestId('game-result')).toContainText(
    'Engine wins by resignation',
  )
  await expect(page.getByRole('button', { name: 'New' })).toBeVisible()
})

test('confirms starting a new game while a game is active', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await page.getByRole('button', { name: 'New' }).click()
  await expect(page.getByTestId('confirmation-dialog')).toContainText(
    'Start a new game?',
  )
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByTestId('confirmation-dialog')).toHaveCount(0)

  await page.getByRole('button', { name: 'New' }).click()
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByTestId('move-list')).toContainText('No moves yet')
})

test('offers a post-game review', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await page.getByRole('button', { name: 'Resign' }).click()
  await page.getByRole('button', { name: 'Confirm' }).click()
  await page.getByRole('button', { name: 'Review game' }).click()

  await expect(page.getByTestId('post-game-review')).toContainText(
    'Estimated Elo',
  )
})

test('does not expose training controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await expect(page.getByText('Before you move')).toHaveCount(0)
  await expect(page.getByLabel('CCTO mode')).toHaveCount(0)
})

test('keeps the settings icon available on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 844 })
  await page.goto('/')

  const boardElement = await page.getByTestId('chessboard').boundingBox()
  const boardCard = await page
    .getByTestId('chessboard')
    .locator('..')
    .boundingBox()
  const toolbar = await page.getByTestId('ccto-toolbar').boundingBox()

  expect(boardElement).not.toBeNull()
  expect(boardCard).not.toBeNull()
  expect(toolbar).not.toBeNull()
  expect(boardElement!.width).toBeLessThanOrEqual(640)
  expect(boardElement!.x + boardElement!.width).toBeLessThanOrEqual(1024)
  expect(toolbar!.y).toBeGreaterThan(boardCard!.y)
  await expect(
    page.getByRole('button', { name: 'Open settings' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Open settings' }).click()
  await expect(
    page.getByTestId('controls-panel').getByRole('button', {
      name: 'Close menu',
    }),
  ).toBeVisible()
})

test('restores candidate display settings from local storage', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByLabel('Candidate display').selectOption('arrows')

  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('ccto-chess-state') ?? '{}'),
  )
  expect(saved.markerStyle).toBe('arrows')

  await page.reload()
  await page.getByRole('button', { name: 'Open settings' }).click()
  await expect(page.getByLabel('Candidate display')).toHaveValue('arrows')
})

test('exports the current game as PGN', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open settings' }).click()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PGN' }).click()
  const download = await downloadPromise

  expect(download.suggestedFilename()).toBe('ccto-chess-game.pgn')
})

test('persists board theme, custom pieces, and haptic settings', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByLabel('Board theme').selectOption('green')
  await page.getByLabel('Piece set').selectOption('custom')
  await page.getByLabel('Haptic feedback').check()

  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('ccto-chess-state') ?? '{}'),
  )
  expect(saved.boardTheme).toBe('green')
  expect(saved.pieceSet).toBe('custom')
  expect(saved.hapticsEnabled).toBe(true)

  await page.reload()
  await page.getByRole('button', { name: 'Open settings' }).click()
  await expect(page.getByLabel('Board theme')).toHaveValue('green')
  await expect(page.getByLabel('Piece set')).toHaveValue('custom')
  await expect(page.getByLabel('Haptic feedback')).toBeChecked()
  await expect(
    page.getByTestId('chessboard').locator('.cm-chessboard'),
  ).toHaveClass(/green/)
  await expect(
    page.getByTestId('chessboard').locator('.cm-chessboard'),
  ).toHaveCount(1)
  await expect(
    page.getByTestId('chessboard').locator('[data-piece]'),
  ).toHaveCount(32)
  await expect(
    page.getByTestId('chessboard').locator('use').first(),
  ).toHaveAttribute('href', /ccto-pieces/)
  await expect(page.getByTestId('chessboard')).toHaveAttribute(
    'aria-busy',
    'false',
  )
})

test('undoes a complete player and engine turn', async ({ page }) => {
  await page.goto('/')
  const board = page.getByTestId('chessboard')

  await board.locator('rect[data-square="e2"]').click()
  await board.locator('rect[data-square="e4"]').click()

  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeEnabled({ timeout: 5000 })
  await undo.click()

  await expect(page.getByText('No moves yet')).toBeVisible()
})

test('renders and persists the chibi piece set', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByLabel('Piece set').selectOption('chibi')

  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('ccto-chess-state') ?? '{}'),
  )
  expect(saved.pieceSet).toBe('chibi')

  const pieces = page.getByTestId('chessboard').locator('use[href*="#wk"]')
  await expect(pieces.first()).toHaveAttribute('href', /chibi-pieces/)

  await page.reload()
  await page.getByRole('button', { name: 'Open settings' }).click()
  await expect(page.getByLabel('Piece set')).toHaveValue('chibi')
})
