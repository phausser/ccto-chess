import { expect, test } from '@playwright/test'

test.use({
  colorScheme: 'dark',
  hasTouch: true,
  viewport: { width: 390, height: 844 },
})

test('keeps the original white and black piece colors in dark mode', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute(
    'content',
    'light dark',
  )

  const board = page.getByTestId('chessboard')
  await expect(board).toHaveAttribute('aria-busy', 'false')
  const whitePawn = board.locator('[data-square=e2][data-piece=wp] use')
  const blackPawn = board.locator('[data-square=e7][data-piece=bp] use')
  await expect(whitePawn).toBeVisible()
  await expect(blackPawn).toBeVisible()
  await expect(whitePawn).toHaveAttribute('href', '#wp')
  await expect(blackPawn).toHaveAttribute('href', '#bp')
  await expect(whitePawn).toHaveCSS('color-scheme', 'light only')

  const renderedBoard = await board.screenshot({ scale: 'css' })
  const { white, black } = await page.evaluate(async (png) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)

    // Sample the opaque body of each e-file pawn from the rendered board.
    const x = Math.floor((canvas.width * 4.5) / 8)
    const pawnColor = (row: number) => {
      const y = Math.floor((canvas.height * (row + 0.7)) / 8)
      return Array.from(context.getImageData(x, y, 1, 1).data).slice(0, 3)
    }
    return { white: pawnColor(6), black: pawnColor(1) }
  }, renderedBoard.toString('base64'))

  expect(white).toEqual([255, 255, 255])
  expect(black).toEqual([0, 0, 0])
})
