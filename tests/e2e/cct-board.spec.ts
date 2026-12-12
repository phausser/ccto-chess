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
