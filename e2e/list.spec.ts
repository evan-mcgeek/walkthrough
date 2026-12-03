import { ONE_STEP } from '../test/helpers';
import { expect, open, record, test } from './walkthrough';

test('the mark opens the list in the same tab, the list opens the walkthrough again, and Back goes between them', async ({ page, repo, url }) => {
  record(repo, ONE_STEP);
  await open(page, url);
  const mark = page.getByRole('link', { name: 'All walkthroughs' });
  await expect(mark).toHaveAttribute('title', 'All walkthroughs');

  await mark.click();
  await expect(page.getByRole('heading', { name: 'Walkthroughs' })).toBeVisible();
  const list = page.url();
  expect(new URL(list).hostname).toBe('127.0.0.1');

  await page.getByRole('button', { name: 'feature/login' }).click();
  await expect(page.locator('body[data-view]')).toBeAttached();
  expect(page.url().startsWith(url)).toBe(true);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Walkthroughs' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('link', { name: 'All walkthroughs' })).toBeVisible();

  // A list already running is the one it opens.
  await page.getByRole('link', { name: 'All walkthroughs' }).click();
  await expect(page.getByRole('heading', { name: 'Walkthroughs' })).toBeVisible();
  expect(page.url()).toBe(list);
  repo.run('stop', '--list');
});
