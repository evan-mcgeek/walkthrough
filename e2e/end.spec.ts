import type { Page } from '@playwright/test';
import { ONE_STEP } from '../test/helpers';
import { catchCopies, expect, lastCopied, open, record, test } from './walkthrough';

const AI_COMMENT = [{ file: 'login.ts', lines: [1, 1], body: 'Everyone gets in.' }];

/** Clicks in the page and says, in the same task, whether the farewell already shows and which animations it started. */
const clickAndLook = (page: Page, selector: string) =>
  page.evaluate(found => {
    document.querySelector<HTMLElement>(found)?.click();
    const shown = document.querySelector('.end-page h1')?.textContent ?? '';
    const names = document.getAnimations().map(running => (running instanceof CSSAnimation ? running.animationName : running.id));
    return { shown, names };
  }, selector);

/** Counts the page's polls from now on. */
const pollsFrom = (page: Page) => {
  const seen = { count: 0 };
  page.on('request', request => {
    if (request.url().endsWith('data/walkthrough.json')) seen.count++;
  });
  return seen;
};

test.describe('a pull request', () => {
  test.use({ args: ['--pr', '212', '--title', 'Due dates for tasks'] });

  test('End session from the submitted box shows the farewell before the server stops, waving once with happy eyes', async ({ page, repo, url }) => {
    record(repo, ONE_STEP);
    record(repo, AI_COMMENT, 'comment');
    await open(page, url, '#summary');
    const listener = repo.background('listen');
    await page.getByRole('radio', { name: 'Request changes' }).check();
    await page.getByRole('button', { name: 'Submit review' }).click();
    await expect(page.getByText('Review submitted')).toBeVisible();
    // The session still runs until End session.
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', 'favicon-awake.svg');
    expect(repo.run('posted', '--address', 'https://example.test/review/7').status).toBe(0);
    const view = page.locator('.review-box.done').getByRole('link', { name: 'View review' });
    await expect(view).toHaveAttribute('href', 'https://example.test/review/7');
    await expect(view.locator('svg')).toHaveCount(1);
    await expect(view).toHaveClass(/\bbtn\b/);
    const ink = await view.evaluate(link => [getComputedStyle(link).color, getComputedStyle(link.querySelector('svg') ?? link).color]);
    expect(ink[0]).toBe(ink[1]);
    expect(ink[0]).toBe(await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('span'));
      probe.style.setProperty('color', 'var(--accent-text)');
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }));
    await listener.ended;

    const { shown, names } = await clickAndLook(page, '.review-box.done .btn.ghost');
    expect(shown).toBe('Session ended');
    expect(names).toContain('wave6');

    const end = page.locator('.end-page');
    await expect(end.getByRole('heading', { level: 1, name: 'Session ended' })).toBeVisible();
    await expect(end.getByText('Review submitted')).toBeVisible();
    await expect(end.getByText('Request changes, with 1 comment, on #212.')).toBeVisible();
    await expect(end.getByRole('link', { name: 'View review' })).toHaveAttribute('href', 'https://example.test/review/7');
    await expect(end.getByRole('heading', { name: 'Pick it up again' })).toBeVisible();
    await expect(end.getByText('Run this in your agent:')).toBeVisible();
    await expect(end.locator('.command code')).toHaveText('/walkthrough:pr 212');
    await expect(end.getByText('A new commit reopens only the steps that changed.')).toBeVisible();
    await expect(end.getByText('You can close this tab.')).toBeVisible();
    await expect(end.locator('.bye6 .hap')).toHaveCount(2);
    await expect(end.locator('.bye6 .eye')).toHaveCount(0);
    await expect(page.locator('#nav')).toBeHidden();
    await expect(page.locator('.change-label')).toHaveText('#212 Due dates for tasks');
    await expect(page.getByRole('link', { name: 'Finish review' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden();
    await expect(page.getByRole('alert')).toBeHidden();
    await expect(page).toHaveTitle('#212 Due dates for tasks · Walkthrough');
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', 'favicon-done.svg');
    await expect.poll(() => fetch(url).then(() => 'up', () => 'down')).toBe('down');
  });

  test('End session from the menu with nothing submitted: nothing was posted, dot eyes, the exact command to copy, and no more polls', async ({ page, repo, url }) => {
    record(repo, ONE_STEP);
    record(repo, AI_COMMENT, 'comment');
    await catchCopies(page);
    await open(page, url);

    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('menuitem', { name: 'End session' }).click();

    const end = page.locator('.end-page');
    await expect(end.getByRole('heading', { level: 1, name: 'Session ended' })).toBeVisible();
    await expect(end.getByText('Nothing was posted.')).toBeVisible();
    await expect(end.getByText('Your 1 comment and Viewed marks are kept for next time.')).toBeVisible();
    await expect(end.getByRole('link', { name: 'View review' })).toHaveCount(0);
    await expect(end.locator('.bye6 .eye')).toHaveCount(2);
    await expect(end.locator('.bye6 .hap')).toHaveCount(0);
    // Nothing went out: never done, never awake.
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', 'favicon-ended.svg');
    const polls = pollsFrom(page);

    await end.getByRole('button', { name: 'Copy command' }).click();
    await expect(end.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await lastCopied(page)).toBe('/walkthrough:pr 212');
    await expect(end.getByRole('button', { name: 'Copy command' })).toBeVisible({ timeout: 4000 });
    expect(polls.count).toBe(0);
  });

  test('the session isn’t running shows only after two failed polls, and Try again brings the page back as it was', async ({ page, repo, url }) => {
    record(repo, ONE_STEP);
    await open(page, url);
    await expect(page.getByRole('heading', { level: 1, name: 'Login' })).toBeVisible();
    const failed = { count: 0, shownAtSecond: true };
    await page.route('**/data/walkthrough.json', async route => {
      failed.count++;
      if (failed.count === 2) failed.shownAtSecond = await page.locator('.end-page').isVisible();
      await route.abort();
    });

    const end = page.locator('.end-page');
    await expect(end.getByRole('heading', { level: 1, name: 'The session isn’t running' })).toBeVisible({ timeout: 8000 });
    expect(failed.count).toBeGreaterThanOrEqual(2);
    expect(failed.shownAtSecond).toBe(false);
    await expect(end.getByText('This page lost its session.')).toBeVisible();
    await expect(
      end.getByText('Nothing is lost; your comments and Viewed marks are saved.'),
    ).toBeVisible();
    await expect(end.locator('.command code')).toHaveText('/walkthrough:pr 212');
    await expect(end.getByText('You can close this tab.')).toHaveCount(0);
    await expect(end.locator('.bye6 .zz')).toHaveCount(1);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', 'favicon-asleep.svg');
    await expect(page.getByText('Could not reach the walkthrough page.')).toHaveCount(0);
    await expect(page.locator('#nav')).toBeHidden();
    expect(await end.evaluate(box => box.getAnimations({ subtree: true }).map(one => (one as CSSAnimation).animationName))).toContain('zz6');

    // The "z" loop pauses while the tab is hidden, as the desk scene does.
    const hide = (hidden: boolean) =>
      page.evaluate(now => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => now });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    const drift = () => end.locator('.zz').evaluate(zz => zz.getAnimations().map(one => one.playState));
    await hide(true);
    expect(await drift()).toEqual(['paused']);
    await hide(false);
    expect(await drift()).toEqual(['running']);

    // The screen's fade-in plays once and may still run on a slow machine; only the loops must stop under reduced motion.
    await end.evaluate(box => Promise.all(box.getAnimations({ subtree: true }).filter(one => one.effect?.getComputedTiming().iterations !== Infinity).map(one => one.finished)));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await end.evaluate(box => box.getAnimations({ subtree: true }).length)).toBe(0);

    await page.unroute('**/data/walkthrough.json');
    await Promise.all([page.waitForRequest('**/data/walkthrough.json'), end.getByRole('button', { name: 'Try again' }).click()]);
    await expect(page.getByRole('heading', { level: 1, name: 'Login' })).toBeVisible();
    await expect(end).toBeHidden();
    await expect(page.locator('#nav')).toBeVisible();
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', 'favicon-awake.svg');
  });
});

/** GitHub's review words shown on the page, in its text or in the tooltips and accessible names of what is visible. */
const reviewWords = (page: Page) =>
  page.evaluate(() => {
    const shown = [...document.querySelectorAll('[title], [aria-label]')].filter(one => one.checkVisibility());
    const texts = [document.body.innerText, ...shown.flatMap(one => [one.getAttribute('title') ?? '', one.getAttribute('aria-label') ?? ''])];
    return texts.flatMap(text => text.match(/Pending|Going out|Finish|Submit review|Approve|Request changes|Summary/g) ?? []);
  });

test('self-review says so from the first screen to the farewell, never with a GitHub review word, and Send to agent hands the fix list over', async ({ page, repo, url }) => {
  record(repo, ONE_STEP);
  await open(page, url, '#summary');

  await expect(page.locator('.change-label')).toHaveText('feature/login');
  await expect(page.locator('.mode-label')).toHaveText('Self-review');
  await expect(page.getByText('Comments go to your agent')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Fix list' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Note to the agent' })).toBeVisible();
  const note = page.getByRole('textbox', { name: 'Note to the agent' });
  await expect(note).toHaveAttribute('placeholder', 'Leave a note');
  await expect(page.getByRole('radio')).toHaveCount(0);
  const heading = page.locator('.summary-section .section-head').first();
  await expect(heading).toHaveText('To fix0');
  await expect(page.getByText('Nothing to fix. Comment on a line.')).toBeVisible();
  const send = page.getByRole('button', { name: 'Send to agent' });
  await expect(send).toBeDisabled();
  await expect(send).toHaveAccessibleDescription('Add a comment to send the list.');
  expect(await reviewWords(page)).toEqual([]);

  record(repo, AI_COMMENT, 'comment');
  await expect(send).toBeEnabled();
  await expect(page.getByText('Add a comment to send the list.')).toBeHidden();
  await page.getByRole('link', { name: '1 Login' }).click();
  await expect(page.locator('.comment-ai .pending-tag')).toHaveText('To fix');
  await page.locator('.file[data-file="app.ts"]').getByRole('button', { name: 'Comment on line 1' }).click();
  await page.locator('.file[data-file="app.ts"]').getByPlaceholder('Leave a comment').fill('Name the app.');
  await page.getByRole('button', { name: 'Add comment' }).click();
  await expect(page.locator('.comment-you .pending-tag')).toHaveText('To fix');
  await expect(page.locator('.summary-row')).toHaveText('Fix list2');
  await expect(page.locator('.summary-row .file-count')).toHaveAttribute('title', '2 to fix');
  await expect(page.locator('.step-link.next')).toHaveText('Fix list');
  const fixList = page.getByRole('banner').getByRole('link', { name: 'Fix list' });
  await expect.poll(() => fixList.innerText()).toBe('Fix list');
  await expect(fixList).toHaveAttribute('title', 'Go to the fix list (G S)');
  expect(await reviewWords(page)).toEqual([]);

  // At 390 the header keeps the label only, and its button still reads Fix list.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.mode-label')).toBeVisible();
  await expect(page.locator('.change-label')).toBeHidden();
  await expect(page.getByText('Comments go to your agent')).toBeHidden();
  await expect.poll(() => fixList.innerText()).toBe('Fix list');
  expect(await reviewWords(page)).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 720 });

  // Every item one line, with its link, Edit and Delete, and no count of unresolved threads.
  await fixList.click();
  await expect(heading).toHaveText('To fix2');
  const items = page.locator('.going-row');
  await expect(items).toHaveText(['AIlogin.ts:1[AI] Everyone gets in.', 'Yapp.ts:1Name the app.']);
  for (const name of ['Edit', 'Delete']) await expect(items.getByRole('button', { name })).toHaveCount(2);
  await expect(page.locator('.counts')).toHaveText('2 files not viewed');
  await note.fill('Fix the login first.');
  const listener = repo.background('listen');
  await send.click();
  const sent = page.locator('.review-box.done');
  await expect(sent).toHaveText('Sent to the agent2 items. The agent is fixing them now.End session');
  await expect(heading).toHaveText('Sent to the agent2');
  await expect(items).toHaveText(['AIlogin.ts:1[AI] Everyone gets in.', 'Yapp.ts:1Name the app.']);
  await expect(items.getByRole('button')).toHaveCount(0);
  await expect(page.locator('.summary-row')).toHaveText('Fix list2');
  const [line] = (await listener.ended).stdout.trim().split('\n');
  expect(JSON.parse(line ?? '{}')).toEqual({ kind: 'submit', id: expect.any(String) as unknown, summary: 'Fix the login first.' });
  expect(await reviewWords(page)).toEqual([]);

  await sent.getByRole('button', { name: 'End session' }).click();
  const end = page.locator('.end-page');
  await expect(end.getByText('Sent to the agent')).toBeVisible();
  await expect(page.locator('.mode-label')).toBeVisible();
  await expect(page.getByText('Comments go to your agent')).toBeVisible();
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', 'favicon-done.svg');
  await expect(end.getByText('2 items. The agent is fixing them in your conversation.')).toBeVisible();
  await expect(end.locator('.command code')).toHaveText('/walkthrough');
  await expect(end.locator('.bye6 .hap')).toHaveCount(2);
  await expect(page).toHaveTitle('feature/login · Walkthrough');
  expect(await reviewWords(page)).toEqual([]);
});
