import type { Page } from '@playwright/test';
import { ONE_STEP, type Repo } from '../test/helpers';
import { expect, open, test } from './walkthrough';

const BODY = `## Why

Tasks need a due date so the list can show what is overdue.
${Array.from({ length: 30 }, (_, at) => `\nParagraph ${String(at + 1)} of what the author wrote, shown in full while the AI finishes its review.\n`).join('')}
The last line of the description.
`;

/** The session records its steps and says the walkthrough is ready, while the page shows the Opening. */
function ready(repo: Repo): void {
  expect(repo.record(ONE_STEP).status).toBe(0);
  expect(repo.run('ready').status).toBe(0);
}

const statusHeight = (page: Page) => page.locator('.status-band').evaluate(band => band.getBoundingClientRect().height);
const scrollTop = (page: Page) => page.locator('#main').evaluate(main => main.scrollTop);

for (const [name, viewport] of [
  ['1440', { width: 1440, height: 900 }],
  ['390', { width: 390, height: 844 }],
] as const)
  test.describe(`at ${name}`, () => {
    test.use({ viewport, args: ['--pr', '212', '--title', 'Due dates for tasks'] });

    test('ready arriving mid-description moves nothing; the pill says so and starts the walkthrough', async ({ page, repo, url }) => {
      expect(repo.record({ author: 'ryo-t', at: new Date().toISOString(), body: BODY }, 'description').status).toBe(0);
      await open(page, url);
      const main = page.locator('#main');
      const anchor = page.locator('.description-body p').filter({ hasText: 'Paragraph 12 ' });
      await anchor.evaluate(paragraph => {
        paragraph.scrollIntoView({ block: 'start' });
      });
      await expect(page.locator('.status-words')).not.toBeInViewport();
      const pill = page.locator('.new-pill');
      await expect(pill).toBeHidden();
      const [top, at, text] = [await scrollTop(page), await anchor.evaluate(paragraph => paragraph.getBoundingClientRect().top), await page.locator('.opening-text').innerText()];

      ready(repo);

      await expect(pill).toHaveText('The walkthrough is ready');
      await expect(pill).toHaveAttribute('aria-live', 'off');
      expect(await scrollTop(page)).toBe(top);
      expect(await anchor.evaluate(paragraph => paragraph.getBoundingClientRect().top)).toBe(at);
      expect(await page.locator('.opening-text').innerText()).toBe(text);
      // Centred over the reading column, 12px under the header.
      const [box, column, pane] = await Promise.all([pill.boundingBox(), page.locator('.opening-reading').boundingBox(), main.boundingBox()]);
      expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - ((column?.x ?? 0) + (column?.width ?? 0) / 2))).toBeLessThanOrEqual(1);
      expect(Math.round((box?.y ?? 0) - (pane?.y ?? 0))).toBe(12);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);

      await pill.click();

      await expect(main.getByRole('heading', { level: 1, name: 'Login' })).toBeVisible();
      await expect(pill).toBeHidden();
      await expect(page.getByRole('link', { name: 'Finish review' })).toBeVisible();
      await expect(page.locator('.opening')).toHaveCount(0);
    });
  });

test.describe('a pull request', () => {
  test.use({ args: ['--pr', '212', '--title', 'Due dates for tasks'] });

  test('in view, the status becomes ready at the same height, says so once, and Start review is the one primary; the pill shows only while the status is out of view', async ({
    page,
    repo,
    url,
  }) => {
    expect(repo.record({ author: 'ryo-t', at: new Date().toISOString(), body: BODY }, 'description').status).toBe(0);
    await open(page, url);
    const live = page.locator('.status-words').getByRole('status');
    await expect(live).toHaveText('Preparing the walkthrough', { useInnerText: true });
    const height = await statusHeight(page);

    ready(repo);

    await expect(live).toHaveText('The walkthrough is ready', { useInnerText: true });
    await expect(page.getByRole('heading', { level: 1, name: 'The walkthrough is ready' })).toBeVisible();
    await expect(page.getByText('The AI is finishing its review, usually within a minute.')).toBeHidden();
    expect(await statusHeight(page)).toBe(height);
    await expect(page.locator('.btn.primary:visible')).toHaveText(['Start review']);
    await expect(page.locator('.new-pill')).toBeHidden();

    await page.locator('.description-body p').last().scrollIntoViewIfNeeded();
    await expect(page.locator('.new-pill')).toHaveText('The walkthrough is ready');
    await page.locator('#main').evaluate(main => {
      main.scrollTop = 0;
    });
    await expect(page.locator('.new-pill')).toBeHidden();

    await page.getByRole('button', { name: 'Start review' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Login' })).toBeVisible();
  });
});

test('J starts the walkthrough once it is ready, and not before', async ({ page, repo, url }) => {
  await open(page, url);
  await page.keyboard.press('j');
  await expect(page.getByRole('heading', { level: 1, name: 'Preparing the walkthrough' })).toBeVisible();

  ready(repo);
  await expect(page.getByRole('heading', { level: 1, name: 'The walkthrough is ready' })).toBeVisible();
  await page.keyboard.press('j');

  await expect(page.getByRole('heading', { level: 1, name: 'Login' })).toBeVisible();
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', 'favicon-awake.svg');
});

test('a step in the step list starts the walkthrough; Your turn plays once and holds; a reload opens on the step', async ({ page, repo, url }) => {
  await open(page, url);
  ready(repo);
  const turn = page.locator('.turn6');
  await expect(turn).toBeVisible();
  await expect(turn).toHaveAccessibleName('The AI turns to you: your turn');
  // The reading scene crossfades away and goes; Your turn ends on its last frame and stays there.
  await expect(page.locator('.desk6:not(.turn6)')).toHaveCount(0);
  await expect.poll(() => turn.evaluate(svg => svg.getAnimations({ subtree: true }).map(one => one.playState)), { timeout: 5000 }).toEqual(Array(5).fill('finished'));
  await expect(turn.locator('.tb')).toHaveCSS('opacity', '1');

  await page.locator('.step-row', { hasText: 'Login' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Login' })).toBeVisible();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Fix list' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Login' })).toBeVisible();
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', 'favicon-awake.svg');
});

test('under reduced motion Your turn is its last frame, still', async ({ page, repo, url }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, url);
  ready(repo);
  const turn = page.locator('.turn6');
  await expect(turn).toBeVisible();

  expect(await turn.evaluate(svg => svg.getAnimations({ subtree: true }).length)).toBe(0);
  await expect(turn.locator('.tb')).toHaveCSS('opacity', '1');
  await expect(turn.locator('.ts')).toHaveCSS('opacity', '1');
  await expect(turn.locator('.tg')).not.toHaveCSS('transform', 'none');
});
