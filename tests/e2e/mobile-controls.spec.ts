import { expect, test } from '@playwright/test'

test('opens the mobile controls bottom sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  const panel = page.getByTestId('controls-panel')
  const toggle = panel.getByRole('button', { name: 'Open' })

  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await toggle.click()

  await expect(panel.getByRole('button', { name: 'Close' })).toBeVisible()
  await expect(panel.getByLabel('CCTO mode')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Checks' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Captures' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Threats' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Optimize' })).toBeVisible()
})

test('shows a result and new-game action after resignation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  const panel = page.getByTestId('controls-panel')
  await panel.getByRole('button', { name: 'Open' }).click()
  await panel.getByRole('button', { name: 'Resign' }).click()

  await expect(page.getByTestId('game-result')).toContainText(
    'Engine wins by resignation',
  )
  await expect(
    panel.getByRole('button', { name: 'Start new game' }),
  ).toBeVisible()
})

test('keeps training controls in the open mobile sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  const panel = page.getByTestId('controls-panel')
  await panel.getByRole('button', { name: 'Open' }).click()
  await panel.getByLabel('CCTO mode').selectOption('training')

  await expect(panel.getByText('Before you move')).toBeInViewport()
  await expect(panel.getByRole('checkbox').first()).toBeInViewport()
})

test('keeps controls beside the board on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 844 })
  await page.goto('/')

  const board = await page.getByTestId('chessboard').locator('..').boundingBox()
  const panel = await page.getByTestId('controls-panel').boundingBox()

  expect(board).not.toBeNull()
  expect(panel).not.toBeNull()
  expect(panel!.x).toBeGreaterThan(board!.x)
  expect(Math.abs(panel!.y - board!.y)).toBeLessThan(2)
  await expect(
    page.getByTestId('controls-panel').getByRole('button', { name: 'Checks' }),
  ).toHaveCSS('font-size', '12px')
  await expect(
    page.getByTestId('controls-panel').getByRole('button', { name: 'Open' }),
  ).toBeHidden()
})
