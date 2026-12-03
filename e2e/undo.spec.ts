import type { Page } from '@playwright/test';
import { expect, open, record, test } from './walkthrough';

const TWO_STEPS = [
  { title: 'Login', explanation: 'Adds login.', files: ['login.ts'] },
  { title: 'App', explanation: 'Bumps the app.', files: ['app.ts'] },
];

const goingOut = (stdout: string) =>
  stdout
    .trim()
    .split('\n')
    .filter(Boolean)
    .map(line => (JSON.parse(line) as { body: string }).body);

const commentsIn = (page: Page) => page.locator('.thread .comment').evaluateAll(rows => rows.map(row => (row.classList.contains('comment-deleted') ? 'deleted' : (row.querySelector('.comment-text')?.textContent.trim() ?? ''))));

test('Delete in a step leaves "Comment deleted." and Undo in place; counts follow both ways; a pane swap makes it final', async ({ page, repo, url }) => {
  record(repo, TWO_STEPS);
  record(repo, [{ file: 'login.ts', lines: [1, 1], body: 'Everyone gets in.' }], 'comment');
  await open(page, url);
  const file = page.locator('.file[data-file="login.ts"]');
  const ai = file.locator('.comment-ai');
  const fileCount = file.locator('.file-comments');
  const listCount = page.locator('.file-row', { hasText: 'login.ts' }).locator('.file-count');
  const pending = page.locator('.summary-row');
  await expect(ai).toContainText('[AI] Everyone gets in.');
  await expect(fileCount).toHaveText('1');
  await expect(listCount).toHaveText('1');
  await expect(pending).toContainText('1');

  await ai.getByRole('button', { name: 'Delete' }).click();
  const deleted = file.locator('.comment-deleted');
  await expect(deleted).toHaveText('Comment deleted.Undo');
  await expect(deleted.getByRole('status')).toHaveText('Comment deleted.');
  await expect(deleted.getByRole('button', { name: 'Undo' })).toBeFocused();
  // The thread keeps its box for the line, with no reply, gutter bubble or stripe mark.
  await expect(file.locator('.thread')).toHaveCount(1);
  await expect(file.locator('.thread-foot')).toBeHidden();
  await expect(file.locator('.gutter-mark')).toHaveCount(0);
  await expect(file.locator('.overview-stripe .tick')).toHaveCount(0);
  await expect(fileCount).toBeHidden();
  await expect(listCount).toHaveAttribute('hidden');
  await expect(pending).toContainText('0');
  expect(repo.run('comments').stdout).toBe('');

  await deleted.getByRole('button', { name: 'Undo' }).click();
  await expect(ai).toContainText('[AI] Everyone gets in.');
  await expect(ai.getByText('Pending')).toBeVisible();
  await expect(ai.getByRole('button', { name: 'Delete' })).toBeFocused();
  await expect(file.locator('.comment-deleted')).toHaveCount(0);
  await expect(file.locator('.gutter-mark.ai')).toHaveCount(1);
  await expect(file.locator('.overview-stripe .tick')).toHaveCount(1);
  await expect(fileCount).toHaveText('1');
  await expect(listCount).not.toHaveAttribute('hidden');
  await expect(listCount).toHaveText('1');
  await expect(pending).toContainText('1');
  expect(goingOut(repo.run('comments').stdout)).toEqual(['[AI] Everyone gets in.']);

  // Leaving the step makes the deletion final: back on it, the line is gone.
  await ai.getByRole('button', { name: 'Delete' }).click();
  await expect(deleted).toBeVisible();
  await page.locator('.step-row', { hasText: 'App' }).click();
  await page.locator('.step-row', { hasText: 'Login' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Login');
  await expect(file.locator('.thread')).toHaveCount(0);
  await expect(file.locator('.comment-deleted')).toHaveCount(0);
  expect(repo.run('comments').stdout).toBe('');
});

test('Undo puts a reply back in its place in its thread', async ({ page, repo, url }) => {
  record(repo, TWO_STEPS);
  record(repo, [{ file: 'login.ts', lines: [1, 1], body: 'Everyone gets in.' }], 'comment');
  await open(page, url);
  const thread = page.locator('.file[data-file="login.ts"] .thread');
  for (const text of ['First reply.', 'Second reply.']) {
    await thread.getByRole('button', { name: 'Reply…' }).click();
    await thread.getByPlaceholder('Reply…').fill(text);
    await thread.getByRole('button', { name: 'Add comment' }).click();
    await expect(thread).toContainText(text);
  }

  await thread.locator('.comment-you', { hasText: 'First reply.' }).getByRole('button', { name: 'Delete' }).click();
  await expect.poll(() => commentsIn(page)).toEqual(['[AI] Everyone gets in.', 'deleted', 'Second reply.']);
  await expect(thread.locator('.thread-foot')).toBeVisible();
  await expect(page.locator('.file[data-file="login.ts"] .file-comments')).toHaveText('2');
  expect(goingOut(repo.run('comments').stdout)).toEqual(['[AI] Everyone gets in.', 'Second reply.']);

  await thread.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => commentsIn(page)).toEqual(['[AI] Everyone gets in.', 'First reply.', 'Second reply.']);
  await expect(thread.locator('.comment-you', { hasText: 'First reply.' }).getByRole('button', { name: 'Delete' })).toBeFocused();
  expect(goingOut(repo.run('comments').stdout)).toEqual(['[AI] Everyone gets in.', 'First reply.', 'Second reply.']);
});

test.describe('a pull request', () => {
  test.use({ args: ['--pr', '212'] });

  test('on the Summary a deleted row keeps its place with its file and line and Undo, until you leave or submit', async ({ page, repo, url }) => {
    record(repo, TWO_STEPS);
    record(
      repo,
      [
        { file: 'login.ts', lines: [1, 1], body: 'Everyone gets in.' },
        { file: 'app.ts', lines: [1, 1], body: 'Read it from the package.' },
        { file: 'login.ts', lines: [1, 1], body: 'Check the password.' },
      ],
      'comment',
    );
    await open(page, url, '#summary');
    const rows = page.locator('.going-row');
    const counter = page.getByRole('heading', { name: /^Going out/ }).locator('.counter');
    await expect(rows).toHaveCount(3);
    await expect(counter).toHaveText('3');

    await rows.first().getByRole('button', { name: 'Delete' }).click();
    const deleted = page.locator('.deleted-row');
    await expect(deleted).toHaveText('login.ts:1Comment deleted.Undo');
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toHaveClass(/deleted-row/);
    await expect(deleted.locator('a')).toHaveCount(0);
    await expect(deleted.getByRole('button', { name: 'Undo' })).toBeFocused();
    await expect(counter).toHaveText('2');
    await expect(page.locator('.summary-row')).toContainText('2');

    await deleted.getByRole('button', { name: 'Undo' }).click();
    await expect(rows.first()).toContainText('[AI] Everyone gets in.');
    await expect(rows.first().getByRole('button', { name: 'Delete' })).toBeFocused();
    await expect(counter).toHaveText('3');

    // Leaving the Summary makes the deletion final.
    await rows.first().getByRole('button', { name: 'Delete' }).click();
    await expect(deleted).toBeVisible();
    await page.locator('.step-row', { hasText: 'Login' }).click();
    await page.getByRole('link', { name: 'Finish review' }).click();
    await expect(rows).toHaveCount(2);
    await expect(deleted).toHaveCount(0);

    // Submitting makes it final too; the deleted comment never goes out.
    await rows.first().getByRole('button', { name: 'Delete' }).click();
    await expect(deleted).toBeVisible();
    await page.getByRole('radio', { name: 'Comment' }).check();
    await page.getByRole('button', { name: 'Submit review' }).click();
    await expect(page.getByText('Review submitted')).toBeVisible();
    await expect(page.getByText('Comment, with 1 comment, on #212.')).toBeVisible();
    await expect(deleted).toHaveCount(0);
    expect(goingOut(repo.run('comments').stdout)).toEqual(['[AI] Check the password.']);
  });
});
