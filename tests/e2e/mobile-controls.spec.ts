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
})
