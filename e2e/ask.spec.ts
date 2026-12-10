import fs from 'node:fs';
import path from 'node:path';
import { ONE_STEP, type Repo, viewAt } from '../test/helpers';
import { expect, open, record, test } from './walkthrough';

type Asked = { kind: string; id: string; text: string; file: string; lines: number[]; thread: unknown[]; conversation: unknown[] };
const asked = async (repo: Repo) => JSON.parse((await repo.background('listen').ended).stdout) as Asked;

test('in self-review Ask AI is a conversation of its own: nothing goes into the thread, and only an added proposal stays', async ({ page, repo, url }) => {
  record(repo, ONE_STEP);
  record(repo, [{ file: 'login.ts', lines: [1, 1], body: 'Everyone gets in.' }], 'comment');
  await open(page, url);
  const thread = page.locator('.thread');
  const count = page.locator('.summary-row .file-count');

  await thread.getByRole('button', { name: 'Ask AI' }).click();
  const asking = page.getByRole('dialog', { name: 'Ask AI about login.ts line 1' });
  await expect(asking.getByRole('button', { name: 'login.ts:1' })).toBeVisible();
  await expect(asking.getByRole('textbox', { name: 'Question' })).toBeFocused();
  await expect(thread.getByRole('button', { name: 'Ask AI' })).toHaveClass(/pressed/);
  await page.keyboard.type('Who can log in?');
  const listening = asked(repo);
  await asking.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(asking.getByText('Answering…')).toBeVisible();
  await expect(asking.getByRole('textbox', { name: 'Follow-up question' })).toBeDisabled();
  await expect(thread.locator('.comment')).toHaveCount(1);

  const first = await listening;
  expect(first).toMatchObject({ kind: 'ask', text: 'Who can log in?', file: 'login.ts', lines: [1, 1], thread: [{ by: 'ai', body: 'Everyone gets in.' }], conversation: [] });
  expect(repo.run('say', '--answer', first.id, 'Everyone: it returns `true`.', '--add', 'Check the password before letting anyone in.').status).toBe(0);

  const card = asking.locator('.ask-card');
  await expect(asking.getByText('Everyone: it returns true.')).toBeVisible();
  await expect(card).toContainText('AITo fixlogin.ts:1[AI] Check the password before letting anyone in.');
  await expect(thread.locator('.comment')).toHaveCount(1);
  await card.getByRole('button', { name: 'Add to fix list' }).click();
  await expect(card.getByRole('status')).toHaveText('Added to the fix list.');
  await expect(card.getByRole('button', { name: 'Undo' })).toBeFocused();
  const item = thread.locator('.comment-ai').filter({ hasText: 'Check the password' });
  await expect(item).toContainText('[AI] Check the password before letting anyone in.');
  await expect(item.getByText('To fix')).toBeVisible();
  await expect(item).toHaveClass(/flash/);
  await expect(count).toHaveText('2');
  expect(repo.run('comments').stdout).toContain('[AI] Check the password before letting anyone in.');

  await card.getByRole('button', { name: 'Undo' }).click();
  await expect(item).toHaveCount(0);
  await expect(count).toHaveText('1');
  await expect(card.getByRole('button', { name: 'Add to fix list' })).toBeFocused();
  await card.getByRole('button', { name: 'Add to fix list' }).click();
  await expect(item).toHaveCount(1);

  // A follow-up comes with the conversation so far; only the latest answer's proposal can be added.
  const follow = asking.getByRole('textbox', { name: 'Follow-up question' });
  await follow.fill('Even with no password?');
  const following = asked(repo);
  await follow.press('Enter');
  const second = await following;
  expect(second.conversation).toEqual([
    { by: 'you', body: 'Who can log in?' },
    { by: 'ai', body: 'Everyone: it returns `true`.' },
  ]);
  expect(second.thread).toEqual([
    { by: 'ai', body: 'Everyone gets in.' },
    { by: 'ai', body: 'Check the password before letting anyone in.' },
  ]);
  expect(repo.run('say', '--answer', second.id, 'Yes, even then.').status).toBe(0);
  await expect(asking.getByText('Yes, even then.')).toBeVisible();
  await expect(asking.locator('.ask-card')).toHaveCount(1);
  await expect(asking.getByRole('button', { name: 'Add to fix list' })).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(asking).toHaveCount(0);
  await expect(thread.getByRole('button', { name: 'Ask AI' })).toBeFocused();
  await expect(thread.locator('.comment')).toHaveCount(2);
  expect((await viewAt(url)).asking).toBeNull();
  expect(repo.run('comments', '--all').stdout).not.toContain('Who can log in?');
});

test('Ask AI on picked lines takes the composer’s text as the question; closing keeps nothing, and a lost question can be asked again', async ({ page, repo, url }) => {
  record(repo, ONE_STEP);
  await open(page, url);
  const file = page.locator('.file[data-file="login.ts"]');

  await file.getByRole('button', { name: 'Comment on line 1' }).click();
  await page.getByPlaceholder('Leave a comment').fill('Who can log in?');
  await page.getByRole('button', { name: 'Ask AI' }).click();
  const asking = page.getByRole('dialog', { name: 'Ask AI about login.ts line 1' });
  await expect(asking.locator('.ask-you .ask-main')).toHaveText('Who can log in?');
  await expect(page.locator('.composer-line')).toHaveCount(0);
  await expect(file.locator('tr.picked')).toHaveCount(1);
  await expect(page.locator('.thread')).toHaveCount(0);

  // No session takes it: once a listen restart has passed, the AI couldn't answer.
  await expect.poll(async () => (await viewAt(url)).asking?.id).toBeTruthy();
  const waiting = fs.readdirSync(repo.state, { recursive: true }).map(String).find(one => one.endsWith('asking.json')) ?? '';
  const then = new Date(Date.now() - 20_000);
  fs.utimesSync(path.join(repo.state, waiting), then, then);
  await expect(asking.getByText('The AI couldn’t answer.')).toBeVisible();

  const listening = asked(repo);
  await asking.getByRole('button', { name: 'Try again' }).click();
  const again = await listening;
  expect(again).toMatchObject({ text: 'Who can log in?', file: 'login.ts', lines: [1, 1], thread: [], conversation: [] });
  expect(repo.run('say', '--answer', again.id, 'Everyone.', '--add', 'Check the password.').status).toBe(0);
  await expect(asking.getByRole('button', { name: 'Add to fix list' })).toBeVisible();

  await page.getByRole('heading', { level: 1 }).click();
  await expect(asking).toHaveCount(0);
  await expect(file.locator('tr.picked')).toHaveCount(0);
  await expect(page.locator('.thread')).toHaveCount(0);
  expect(repo.run('comments').stdout).toBe('');
  expect(repo.run('say', '--answer', again.id, 'Late.').status).toBe(1);
});

test.describe('in PR review', () => {
  test.use({ args: ['--pr', '212'] });

  test('Ask AI on picked lines still answers in the thread, and the answer never goes out', async ({ page, repo, url }) => {
    record(repo, ONE_STEP);
    await open(page, url);
    const listener = repo.background('listen');

    await page.locator('.file[data-file="login.ts"]').getByRole('button', { name: 'Comment on line 1' }).click();
    await page.getByPlaceholder('Leave a comment').fill('Who can log in?');
    await page.getByRole('button', { name: 'Ask AI' }).click();

    const thread = page.locator('.thread').first();
    await expect(thread).toContainText('Ask AI: Who can log in?');
    await expect(thread.getByText('Answering…')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const { stdout } = await listener.ended;
    const ask = JSON.parse(stdout) as { kind: string; id: string; file: string; lines: number[] };
    expect(ask).toMatchObject({ kind: 'ask', file: 'login.ts', lines: [1, 1], text: 'Who can log in?' });
    expect(ask).not.toHaveProperty('conversation');
    expect(repo.run('say', '--answer', ask.id, 'Everyone: it returns true.', '--add', 'Check it.').stderr).toContain('answer without --add');
    expect(repo.run('say', '--answer', ask.id, 'Everyone: it returns true.').status).toBe(0);

    await expect(thread.locator('.comment-ai')).toContainText('Everyone: it returns true.');
    await expect(thread.getByText('Answering…')).toHaveCount(0);
    await expect(thread.locator('.ai-tag')).toHaveCount(0);
    expect(repo.run('comments').stdout).toBe('');
  });
});
