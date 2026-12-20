import { expect, test } from '@playwright/test'

test('removes legal move markers when move selection is canceled', async ({
  page,
}) => {
  await page.goto('/')

  const board = page.getByTestId('chessboard')
  const legalMoveMarkers = board.locator('g.markers use.marker-dot')
  const selection = board.locator('[data-square=e2] .marker-selection')

  await board.locator('rect[data-square="e2"]').click()
  await expect(legalMoveMarkers).toHaveCount(2)
  await expect(selection).toHaveCount(1)

  await board.locator('rect[data-square="e2"]').click()
  await expect(legalMoveMarkers).toHaveCount(0)
  await expect(selection).toHaveCount(0)
})

for (const pieceSet of ['standard', 'custom', 'chibi']) {
  test(`centers small legal-move dots with the ${pieceSet} piece set`, async ({
    page,
  }) => {
    await page.addInitScript((set) => {
      localStorage.setItem(
        'chessbar-web-state',
        JSON.stringify({
          fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
          pieceSet: set,
        }),
      )
    }, pieceSet)
    await page.goto('/')
    const board = page.getByTestId('chessboard')
    await board.locator('rect[data-square=e2]').click()
    await expect(board.locator('.marker-dot')).toHaveCount(2)
    const dot = board.locator('[data-square=e4] .marker-dot')
    await expect(dot).toHaveAttribute('href', /^\/[^#]+#markerDot$/)
    await expect(dot).toBeVisible()

    const square = (await board.locator('rect[data-square=e4]').boundingBox())!
    const point = (await dot.boundingBox())!
    expect(point.width / square.width).toBeCloseTo(0.3, 1)
    expect(point.x + point.width / 2).toBeCloseTo(
      square.x + square.width / 2,
      0,
    )
    expect(point.y + point.height / 2).toBeCloseTo(
      square.y + square.height / 2,
      0,
    )
  })
}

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

test('shows moves and their CCTO tags below the board on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const board = page.getByTestId('chessboard')

  await board.locator('rect[data-square="b1"]').click()
  await board.locator('rect[data-square="c3"]').click()

  const gameInfo = page.getByTestId('game-info')

  await expect(gameInfo).toContainText('Nc3')
  await expect(gameInfo).toContainText('Optimize')
  expect((await gameInfo.boundingBox())!.y).toBeGreaterThan(
    (await board.boundingBox())!.y + (await board.boundingBox())!.height,
  )
})

test('places the move history in a desktop sidebar without framing the board', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 844 })
  await page.goto('/')

  const board = await page.getByTestId('chessboard').boundingBox()
  const history = await page.getByTestId('game-info').boundingBox()
  const actions = await page
    .getByRole('navigation', { name: 'Game actions' })
    .boundingBox()
  expect(history!.x).toBeGreaterThan(board!.x + board!.width)
  expect(history!.y).toBeLessThan(board!.y)
  expect(actions!.x).toBe(board!.x)
  await expect(page.locator('.game-layout')).toHaveCSS(
    'border-top-width',
    '0px',
  )
  await expect(page.getByTestId('move-list')).toHaveCSS('overflow-y', 'auto')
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
  const queen = page.locator('g.promotion-dialog-button-group[data-piece="wq"]')
  await expect(queen.locator('use')).toHaveAttribute(
    'href',
    /cburnett-pieces[^#]*#wq$/,
  )
  await queen.click()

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

test('adjusts the square board to viewport height and width', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 900 })
  await page.goto('/')
  const board = page.getByTestId('chessboard')
  await expect(board).toHaveAttribute('aria-busy', 'false')
  const tall = (await board.boundingBox())!
  await page.setViewportSize({ width: 1200, height: 520 })
  await expect
    .poll(async () => (await board.boundingBox())!.width)
    .toBeLessThan(tall.width)
  await expect
    .poll(
      async () =>
        (await board.locator('rect[data-square=e2]').boundingBox())!.width,
    )
    .toBeLessThan(50)
  await expect
    .poll(async () => {
      const { width, height } = (await board.boundingBox())!
      return Math.abs(width - height)
    })
    .toBeLessThan(2)
  const toolbar = (await page
    .getByRole('navigation', { name: 'Game actions' })
    .boundingBox())!
  expect(toolbar.y + toolbar.height).toBeLessThanOrEqual(520)

  await page.setViewportSize({ width: 350, height: 800 })
  await expect
    .poll(async () => (await board.boundingBox())!.width)
    .toBeGreaterThan(300)
  await expect
    .poll(async () => {
      const { width, height } = (await board.boundingBox())!
      return Math.abs(width - height)
    })
    .toBeLessThan(2)
  const narrow = (await board.boundingBox())!
  expect(narrow.x + narrow.width).toBeLessThanOrEqual(350)
  const history = (await page.getByTestId('game-info').boundingBox())!
  expect(history.y).toBeGreaterThan(narrow.y + narrow.height)
})

test('highlights a legal drag destination and the last move squares', async ({
  page,
}) => {
  await page.goto('/')
  const board = page.getByTestId('chessboard')
  await expect(board).toHaveAttribute('aria-busy', 'false')
  const from = (await board.locator('rect[data-square=e2]').boundingBox())!
  const to = (await board.locator('rect[data-square=e4]').boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 10,
  })
  await expect(
    page.locator('.cm-chessboard-draggable-piece use'),
  ).toHaveAttribute('href', /cburnett-pieces[^#]*#wp$/)
  await expect(board.locator('[data-square=e2] .marker-selection')).toHaveCount(
    1,
  )
  await expect(
    board.locator('[data-square=e4] .marker-legal-hover'),
  ).toHaveCount(1)
  await page.mouse.up()
  await expect(page.locator('.cm-chessboard-draggable-piece')).toHaveCount(0)
  await expect(board.locator('.marker-dot')).toHaveCount(0)
  await expect(
    board.locator('.marker-selection, .marker-legal-hover'),
  ).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  await page.getByRole('button', { name: /1\. e4/ }).click()
  await expect(board.locator('[data-square=e2] .marker-last-move')).toHaveCount(
    1,
  )
  await expect(
    board.locator('[data-square=e4] .marker-last-destination'),
  ).toHaveCount(1)
})

test('marks occupied legal targets with a capture ring', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'chessbar-web-state',
      JSON.stringify({
        fen: '4k3/8/8/8/8/p7/8/R3K3 w - - 0 1',
      }),
    )
  })
  await page.goto('/')
  const board = page.getByTestId('chessboard')
  await board.locator('rect[data-square=a1]').click()
  await expect(board.locator('[data-square=a3] .marker-bevel')).toHaveAttribute(
    'href',
    /#markerBevel$/,
  )
  await expect(board.locator('[data-square=a3] .marker-bevel')).toBeVisible()
  await expect(board.locator('[data-square=a2] .marker-dot')).toBeVisible()
})
