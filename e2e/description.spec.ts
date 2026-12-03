import type { Locator, Page } from '@playwright/test';
import type { Repo } from '../test/helpers';
import { expect, open, record, test } from './walkthrough';

const twoDaysAgo = () => new Date(Date.now() - 2 * 86_400_000).toISOString();

const LONG = `## Why

Tasks need a due date so the list can show what is overdue.

## What changes

- An optional \`dueDate\` on create and edit
- Invalid dates return 400

## Screenshots

![The task list with an overdue task](https://example.com/tasks.png)

## Checklist

- [x] Migration tested
- [ ] Date picker checked on a phone

\`\`\`ts
export const due = (task: Task) => task.dueDate;
\`\`\`

See the [API notes](https://example.com/api) for the new field.
${'\nOne more paragraph the author wrote, which is shown in full.\n'.repeat(12)}
The last line of the description.
`;

/** How much of a box's list shows under its header: none once folded. */
const foldedHeight = (box: Locator) => box.locator('.fold-inner').evaluate(inner => inner.getBoundingClientRect().height);

/** Where two elements sit, to tell beside from above. */
const boxes = (page: Page, ...selectors: string[]) => Promise.all(selectors.map(async selector => page.locator(selector).first().boundingBox()));

test.describe('a pull request', () => {
  test.use({ args: ['--pr', '212', '--title', 'Due dates for tasks'] });

  test('the Opening shows its description as the author wrote it, in full, under the status, with the files beside it', async ({ page, repo, url }) => {
    expect(repo.record({ author: 'ryo-t', at: twoDaysAgo(), body: LONG }, 'description').status).toBe(0);
    await open(page, url);
    const box = page.locator('.description-box');

    await expect(box.locator('.box-head')).toHaveText(/^Description\s*RT\s*ryo-t\s*2 days ago$/);
    await expect(box.getByRole('heading', { level: 2, name: 'Description' })).toBeVisible();
    await expect(box.locator('.description-body h2')).toHaveText(['Why', 'What changes', 'Screenshots', 'Checklist']);
    await expect(box.locator('.description-body ul:not(.contains-task-list) li')).toHaveText(['An optional dueDate on create and edit', 'Invalid dates return 400']);
    await expect(box.locator('.description-body img')).toHaveCount(0);
    await expect(box.locator('.image-alt')).toHaveText('The task list with an overdue task');
    const boxes_ = box.getByRole('checkbox');
    await expect(boxes_).toHaveCount(2);
    await expect(boxes_.nth(0)).toBeChecked();
    await expect(boxes_.nth(1)).not.toBeChecked();
    for (const one of await boxes_.all()) await expect(one).toBeDisabled();
    await expect(box.locator('pre')).toContainText('export const due = (task: Task) => task.dueDate;');
    const link = box.getByRole('link', { name: 'API notes' });
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(box.getByText('The last line of the description.')).toBeVisible();
    expect(await box.evaluate(element => element.scrollHeight - element.clientHeight)).toBe(0);
    await expect(page.locator('.commits-box')).toHaveCount(0);
    await expect(box.locator('button')).toHaveCount(0);

    const [scene, words, files, reading] = await boxes(page, '.status-band .desk-scene', '.status-words', '.opening-files', '.opening-reading');
    expect(scene?.width).toBe(280);
    expect(Math.round((words?.x ?? 0) - (scene?.x ?? 0) - (scene?.width ?? 0))).toBe(24);
    expect(files?.width).toBe(340);
    expect(Math.round((files?.x ?? 0) - (reading?.x ?? 0) - (reading?.width ?? 0))).toBe(40);

    const filesTop = files?.y ?? 0;
    await page.locator('#main').evaluate(main => {
      main.scrollBy(0, 600);
    });
    await expect.poll(async () => (await page.locator('.opening-files').boundingBox())?.y).toBeLessThanOrEqual(filesTop);
    await expect(page.locator('.opening-files')).toBeInViewport();
  });

  test('a short description shows alone, and one with nothing in it says so and lists the commits', async ({ page, repo, url }) => {
    expect(repo.record({ author: 'ryo-t', at: twoDaysAgo(), body: 'Adds an optional due date to tasks.' }, 'description').status).toBe(0);
    await open(page, url);
    await expect(page.locator('.description-body')).toHaveText('Adds an optional due date to tasks.');
    await expect(page.locator('.commits-box')).toHaveCount(0);

    expect(repo.record({ author: 'ryo-t', at: twoDaysAgo(), body: ' \n' }, 'description').status).toBe(0);
    await expect(page.locator('.description-box .box-body')).toHaveText('No description provided.');
    await expect(page.locator('.commits-box .box-head')).toHaveText(/^Commits\s*1$/);
    await expect(page.locator('.commit-list li')).toHaveText([/^Add login\s*[0-9a-f]{7}$/]);
  });

  test('a fold holds while the Opening redraws with what the session records', async ({ page, repo, url }) => {
    expect(repo.record({ author: 'ryo-t', at: twoDaysAgo(), body: '' }, 'description').status).toBe(0);
    await open(page, url);
    await page.getByRole('button', { name: /^Commits/ }).click();
    await page.getByRole('button', { name: /^2 changed files/ }).click();

    expect(repo.record({ author: 'ryo-t', at: new Date().toISOString(), body: '' }, 'description').status).toBe(0);
    await expect(page.locator('.box-time')).toHaveText('now');
    await expect(page.getByRole('button', { name: /^Commits/ })).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('button', { name: /^2 changed files/ })).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => foldedHeight(page.locator('.commits-box'))).toBe(0);
  });

  test('raw HTML and scripts in the description do nothing and show as text', async ({ page, repo, url }) => {
    const body = 'Before\n\n<script>window.hacked = 1</script>\n\nInline <img src="x" onerror="window.hacked = 2"> and [a link](javascript:window.hacked=3).\n\n<!-- a template hint -->\n\nAfter';
    expect(repo.record({ author: 'ryo-t', at: twoDaysAgo(), body }, 'description').status).toBe(0);
    await open(page, url);
    const text = page.locator('.description-body');

    await expect(text).toContainText('<script>window.hacked = 1</script>');
    await expect(text).not.toContainText('a template hint');
    await expect(text.locator('script, img, [onerror]')).toHaveCount(0);
    await expect(text.locator('a')).toHaveCount(0);
    await expect(text).toContainText('After');
    expect(await page.evaluate(() => (window as unknown as { hacked?: number }).hacked)).toBeUndefined();
  });
});

test('your own branch shows its commits, and the commits and changed files fold from their header', async ({ page, url }) => {
  await open(page, url);
  const commits = page.locator('.commits-box');
  const files = page.locator('.changed-files');
  await expect(page.locator('.description-box')).toHaveCount(0);
  await expect(commits.locator('.commit-list li')).toHaveText([/^Add login\s*[0-9a-f]{7}$/]);
  await expect(commits.locator('.commit-sha')).toHaveCSS('font-family', /Geist Mono/);

  const commitsHead = commits.getByRole('button', { name: /^Commits/ });
  const filesHead = files.getByRole('button', { name: /^2 changed files/ });
  await expect(commitsHead).toHaveAttribute('aria-expanded', 'true');
  await expect(filesHead).toHaveAttribute('aria-expanded', 'true');

  await commitsHead.click();
  await expect(commitsHead).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(() => foldedHeight(commits)).toBe(0);
  await expect(commits.locator('.fold-body')).toHaveJSProperty('inert', true);
  await filesHead.press('Enter');
  await expect(filesHead).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(() => foldedHeight(files)).toBe(0);

  await commitsHead.click();
  await expect(commitsHead).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(() => foldedHeight(commits)).toBeGreaterThan(30);
  await expect(commits.locator('.fold-body')).toHaveJSProperty('inert', false);
});

test.describe('at 390', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, args: ['--pr', '212', '--title', 'Due dates for tasks'] });

  test('the scene sits above the words, the files come last, and nothing scrolls sideways', async ({ page, repo, url }) => {
    expect(repo.record({ author: 'ryo-t', at: twoDaysAgo(), body: LONG }, 'description').status).toBe(0);
    await open(page, url);
    await expect(page.locator('.description-body h2').first()).toBeVisible();

    const [scene, words, text, files] = await boxes(page, '.status-band .desk-scene', '.status-words', '.opening-text', '.opening-files');
    expect(scene?.width).toBe(240);
    expect((words?.y ?? 0) >= (scene?.y ?? 0) + (scene?.height ?? 0)).toBe(true);
    expect((files?.y ?? 0) > (text?.y ?? 0) + (text?.height ?? 0)).toBe(true);
    expect((await page.locator('.changed-files .fold-head').boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(await page.locator('#main').evaluate(main => main.scrollWidth - main.clientWidth)).toBe(0);
  });
});

const TWO_STEPS = [
  { title: 'Login', explanation: 'Adds login.', files: ['login.ts'] },
  { title: 'App', explanation: 'Wires login in.', files: ['app.ts'] },
];

/** The walkthrough in two steps, opened from the Opening with Start review. */
async function startReview(page: Page, repo: Repo, url: string): Promise<void> {
  await open(page, url);
  record(repo, TWO_STEPS);
  await page.getByRole('button', { name: 'Start review' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Login' })).toBeVisible();
}

test.describe('step 1, a pull request', () => {
  test.use({ args: ['--pr', '212', '--title', 'Due dates for tasks'] });

  test('the description is a closed row above the title that opens to what the Opening showed, and holds while you move', async ({ page, repo, url }) => {
    expect(repo.record({ author: 'ryo-t', at: twoDaysAgo(), body: LONG }, 'description').status).toBe(0);
    await open(page, url);
    await expect(page.locator('.description-box code[data-coloured]')).toBeAttached();
    const shown = await page.locator('.description-box .box-body').innerHTML();
    record(repo, TWO_STEPS);
    await page.getByRole('button', { name: 'Start review' }).click();
    const title = page.getByRole('heading', { level: 1, name: 'Login' });
    await expect(title).toBeVisible();

    const row = page.locator('.description-row');
    const head = row.getByRole('button', { name: /^Description/ });
    await expect(head).toHaveText(/^Description\s*RT\s*ryo-t\s*2 days ago$/);
    await expect(head).toHaveAttribute('aria-expanded', 'false');
    await expect(row.locator('.fold-body')).toHaveJSProperty('inert', true);
    expect(await foldedHeight(row)).toBe(0);
    const [box, heading] = await Promise.all([row.boundingBox(), title.boundingBox()]);
    expect(Math.round((heading?.y ?? 0) - (box?.y ?? 0) - (box?.height ?? 0))).toBe(24);
    expect((await head.boundingBox())?.height).toBe(40);
    // The row's header is no heading; the author's own headings sit in its body.
    expect(await page.locator('#main :is(h1, h2, h3, h4, h5, h6, [role="heading"]):not(.fold-body *)').first().evaluate(heading => heading.textContent)).toBe('Login');
    // After the Opening it is the one place the description shows.
    await expect(page.getByText('Description', { exact: true })).toHaveCount(1);

    await head.press('Enter');
    await expect(head).toHaveAttribute('aria-expanded', 'true');
    await expect(head).toBeFocused();
    await expect(head).toHaveCSS('outline-style', 'solid');
    await expect.poll(() => foldedHeight(row)).toBeGreaterThan(300);
    await expect.poll(() => row.locator('.box-body').innerHTML()).toBe(shown);
    await expect(row.locator('.commit-list')).toHaveCount(0);

    await page.locator('.step-row', { hasText: 'App' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'App' })).toBeVisible();
    await expect(page.locator('.description-row')).toHaveCount(0);
    await expect(page.getByText('Description', { exact: true })).toHaveCount(0);

    await page.locator('.step-row', { hasText: 'Login' }).click();
    await expect(title).toBeVisible();
    await expect(head).toHaveAttribute('aria-expanded', 'true');
    await head.click();
    await expect(head).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => foldedHeight(row)).toBe(0);
  });

  test('an empty description opens to "No description provided." and the commits', async ({ page, repo, url }) => {
    expect(repo.record({ author: 'ryo-t', at: twoDaysAgo(), body: '' }, 'description').status).toBe(0);
    await startReview(page, repo, url);
    const row = page.locator('.description-row');
    await row.getByRole('button', { name: /^Description/ }).click();
    await expect(row.locator('.description-empty')).toHaveText('No description provided.');
    await expect(row.locator('.fold-inner .box-head')).toHaveText(/^Commits\s*1$/);
    await expect(row.locator('.commit-list li')).toHaveText([/^Add login\s*[0-9a-f]{7}$/]);
  });
});

test('on your own branch step 1 starts with the commits, folded, and J and K pass over them', async ({ page, repo, url }) => {
  await startReview(page, repo, url);
  const row = page.locator('.description-row');
  const head = row.getByRole('button', { name: /^Commits/ });
  await expect(head).toHaveText(/^Commits\s*1$/);
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  await head.click();
  await expect(row.locator('.commit-list li')).toHaveText([/^Add login\s*[0-9a-f]{7}$/]);
  await expect(row.locator('.box-body')).toHaveCount(0);

  await page.keyboard.press('j');
  await expect(page.locator('.file.on')).toHaveAttribute('data-file', 'login.ts');
  await page.keyboard.press('j');
  await expect(page.getByRole('heading', { level: 1, name: 'App' })).toBeVisible();
  await expect(page.locator('.file.on')).toHaveAttribute('data-file', 'app.ts');
  await page.keyboard.press('k');
  await expect(page.getByRole('heading', { level: 1, name: 'Login' })).toBeVisible();
  await expect(page.locator('.file.on')).toHaveAttribute('data-file', 'login.ts');
  await page.keyboard.press('k');
  await expect(page.locator('.file.on')).toHaveAttribute('data-file', 'login.ts');
  await expect(head).not.toBeFocused();
});

test.describe('step 1 at 390', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, args: ['--pr', '212', '--title', 'Due dates for tasks'] });

  test('the row is a 44px target and opens without scrolling sideways', async ({ page, repo, url }) => {
    expect(repo.record({ author: 'ryo-t', at: twoDaysAgo(), body: LONG }, 'description').status).toBe(0);
    await startReview(page, repo, url);
    const row = page.locator('.description-row');
    const head = row.getByRole('button', { name: /^Description/ });
    expect((await head.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await head.tap();
    await expect(head).toHaveAttribute('aria-expanded', 'true');
    await expect(row.locator('.description-body h2').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(await page.locator('#main').evaluate(main => main.scrollWidth - main.clientWidth)).toBe(0);
  });
});
