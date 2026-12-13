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

test('shows Optimize in the complete training scan', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByLabel('CCTO mode').selectOption('training')

  await expect(
    page.getByRole('button', { name: 'Optimize candidates' }),
  ).toBeVisible()
  await expect(page.getByRole('checkbox').last()).toBeVisible()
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
    .locator('use.marker-circle-ccto-optimizations')
  expect(await markers.count()).toBeGreaterThan(0)
})
