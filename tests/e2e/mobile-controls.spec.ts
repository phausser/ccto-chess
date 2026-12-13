import { expect, test } from '@playwright/test'

test('opens the hamburger menu and keeps the CCTO toolbar below the board', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  const menuButton = page.getByRole('button', { name: 'Open menu' })
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false')
  await menuButton.click()

  await expect(
    page.getByTestId('controls-panel').getByRole('button', {
      name: 'Close menu',
    }),
  ).toBeVisible()
  await expect(page.getByLabel('CCTO mode')).toBeVisible()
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

test('shows a result and new-game action after resignation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('button', { name: 'Resign' }).click()

  await expect(page.getByTestId('game-result')).toContainText(
    'Engine wins by resignation',
  )
  await expect(
    page.getByRole('button', { name: 'Start new game' }),
  ).toBeVisible()
})

test('keeps training controls in the open hamburger menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByLabel('CCTO mode').selectOption('training')

  await expect(page.getByText('Before you move')).toBeVisible()
  await expect(page.getByRole('checkbox').first()).toBeVisible()
})

test('keeps the hamburger menu available on desktop', async ({ page }) => {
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
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible()
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(
    page.getByTestId('controls-panel').getByRole('button', {
      name: 'Close menu',
    }),
  ).toBeVisible()
})

test('restores the selected CCTO mode from local storage', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByLabel('CCTO mode').selectOption('training')

  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('ccto-chess-state') ?? '{}'),
  )
  expect(saved.cctoMode).toBe('training')

  await page.reload()
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(page.getByLabel('CCTO mode')).toHaveValue('training')
})

test('undoes a complete player and engine turn', async ({ page }) => {
  await page.goto('/')
  const board = page.getByTestId('chessboard')

  await board.locator('rect[data-square="e2"]').click()
  await board.locator('rect[data-square="e4"]').click()

  await page.getByRole('button', { name: 'Open menu' }).click()
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeEnabled({ timeout: 5000 })
  await undo.click()

  await expect(page.getByText('No moves yet')).toBeVisible()
})
