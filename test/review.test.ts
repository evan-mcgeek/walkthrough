import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { git, makeRepo, ONE_STEP, postTo, type Repo, until, viewAt } from './helpers';

let repo: Repo;
afterEach(async () => {
  repo.run('stop');
  await repo.settled();
});

const lines = (stdout: string) =>
  stdout
    .trim()
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line) as Record<string, unknown>);

const THREAD = {
  id: '1042',
  file: 'login.ts',
  lines: [1, 1],
  author: 'dana-k',
  at: '2026-11-23T09:30:00Z',
  body: 'Does this let everyone in?',
  replies: [{ author: 'ryo-t', at: '2026-11-24T10:00:00Z', body: 'Yes, for now.' }],
};

function started(...args: string[]) {
  repo = makeRepo();
  repo.run('start', ...args);
  repo.record(ONE_STEP);
  return repo.url();
}

describe('walkthrough listen', () => {
  test('wakes for Ask AI and the submit only; a question and its answer never reach the review or a thread', async () => {
    const page = started('--pr', '212');
    expect((await postTo(page, '/comment', { file: 'login.ts', lines: [1, 1], text: 'Nit.' })).status).toBe(200);
    const [thread] = (await viewAt(page)).threads;
    const nit = thread?.comments[0]?.id;
    expect((await postTo(page, '/ask', { thread: thread?.id, text: 'Is this safe?' })).status).toBe(400);
    expect((await postTo(page, '/ask', { thread: thread?.id, text: 'Is this safe?', conversation: [] })).status).toBe(200);

    const [ask] = lines((await repo.background('listen').ended).stdout);
    expect(ask).toEqual({ kind: 'ask', id: ask?.['id'], text: 'Is this safe?', file: 'login.ts', lines: [1, 1], thread: [{ id: nit, by: 'you', body: 'Nit.' }], conversation: [] });
    expect(repo.run('say', '--answer', String(ask?.['id']), 'Yes: nothing reads it.', '--add', '[AI] Say who calls it.').stdout).toBe('Answered on the page, proposing the comment to add.\n');
    expect((await viewAt(page)).asking?.answer).toEqual({ text: 'Yes: nothing reads it.', action: { kind: 'reply', text: 'Say who calls it.' } });
    expect((await postTo(page, '/ask', { add: ask?.['id'] })).status).toBe(200);
    expect((await viewAt(page)).threads.map(one => one.comments.map(said => [said.by, said.body]))).toEqual([
      [
        ['you', 'Nit.'],
        ['ai', 'Say who calls it.'],
      ],
    ]);
    expect((await postTo(page, '/submit', { type: 'approve', summary: 'Fine.' })).status).toBe(200);

    const said = fs.readdirSync(repo.state, { recursive: true }).map(String).filter(one => /review\.jsonl$|walkthrough\.json$/.test(one));
    expect(said).toHaveLength(2);
    for (const file of said) expect(fs.readFileSync(path.join(repo.state, file), 'utf8')).not.toMatch(/Is this safe|nothing reads it/);
    expect(repo.run('comments', '--all').stdout).not.toMatch(/Is this safe|nothing reads it/);
    expect(lines((await repo.background('listen').ended).stdout)).toMatchObject([{ kind: 'submit', type: 'approve', summary: 'Fine.' }]);
    expect(repo.run('say', 'No id').status).toBe(1);
  });

  test('an answer carries at most one action, and only one that fits what was asked about', async () => {
    const page = started('--pr', '212');
    repo.record([{ file: 'login.ts', lines: [1, 1], body: 'Everyone gets in.' }], 'comment');
    expect((await postTo(page, '/comment', { file: 'login.ts', lines: [1, 1], text: 'Mine.' })).status).toBe(200);
    const [ai, mine] = (await viewAt(page)).threads;
    const aiComment = String(ai?.comments[0]?.id);
    const say = (...args: string[]) => repo.run('say', '--answer', String((asked as { id: string } | undefined)?.id), 'Because.', ...args);
    let asked: unknown;
    const ask = async (where: Record<string, unknown>) => {
      expect((await postTo(page, '/ask', { ...where, text: 'Why?', conversation: [] })).status).toBe(200);
      asked = (await viewAt(page)).asking;
    };

    await ask({ file: 'login.ts', lines: [1, 1] });
    expect(say('--delete', aiComment).stderr).toContain('asked on lines with no thread');
    expect(say('--add', 'A', '--delete', aiComment).stderr).toContain('one action');
    expect(say('--add', 'Check it.').status).toBe(0);
    expect((await viewAt(page)).asking?.answer?.action).toEqual({ kind: 'comment', text: 'Check it.' });

    await ask({ thread: mine?.id });
    expect(say('--delete', String(mine?.comments[0]?.id)).stderr).toContain('not your own pending comment');
    expect(say('--delete', aiComment).stderr).toContain('is in the thread the person asked about');

    await ask({ thread: ai?.id });
    expect(say('--delete', aiComment).stdout).toBe('Answered on the page, proposing to delete your comment.\n');
    expect((await viewAt(page)).asking?.answer?.action).toEqual({ kind: 'delete', comment: aiComment });
    expect((await postTo(page, '/ask', { add: (asked as { id: string }).id })).status).toBe(400);

    expect((await postTo(page, '/submit', { type: 'comment', summary: '' })).status).toBe(200);
    await ask({ thread: ai?.id });
    expect(say('--add', 'Check it.').stderr).toContain('carries no action');
    expect(say().status).toBe(0);
  });

  test('on your own change the action adds an item to the fix list, once; closing ends the conversation', async () => {
    const page = started();
    const conversation = [
      { by: 'you', body: 'Who can log in?' },
      { by: 'ai', body: 'Everyone.' },
    ];
    expect((await postTo(page, '/ask', { file: 'login.ts', lines: [1, 1], text: 'Why?', conversation })).status).toBe(200);
    const [ask] = lines((await repo.background('listen').ended).stdout);
    expect(ask).toEqual({ kind: 'ask', id: ask?.['id'], text: 'Why?', file: 'login.ts', lines: [1, 1], thread: [], conversation });
    const id = String(ask?.['id']);
    expect(repo.run('say', '--answer', id, 'No reason.', '--add', 'Check the password.').status).toBe(0);
    expect(repo.run('say', '--answer', id, 'Again.').stderr).toContain('already answered');
    expect((await viewAt(page)).asking?.answer?.action).toEqual({ kind: 'fix', text: 'Check the password.' });
    expect((await postTo(page, '/ask', { add: id })).status).toBe(200);
    expect((await postTo(page, '/ask', { add: id })).status).toBe(400);
    const [added] = (await viewAt(page)).threads.flatMap(one => one.comments);
    expect(added).toMatchObject({ by: 'ai', body: 'Check the password.', pending: true });
    expect((await viewAt(page)).asking?.added).toBe(added?.id);

    expect((await postTo(page, '/ask', { close: true })).status).toBe(200);
    expect((await viewAt(page)).asking).toBeNull();
    expect(repo.run('say', '--answer', id, 'Late.').stderr).toContain('the person closed that conversation');
  });

  test('a question nobody takes fails once no listen has run for a restart, and closing takes it off the inbox', async () => {
    const page = started();
    expect((await postTo(page, '/ask', { file: 'login.ts', lines: [1, 1], text: 'Why?', conversation: [] })).status).toBe(200);
    expect((await viewAt(page)).asking?.failed).toBeUndefined();
    const asking = fs.readdirSync(repo.state, { recursive: true }).map(String).find(one => one.endsWith('asking.json')) ?? '';
    const then = new Date(Date.now() - 20_000);
    fs.utimesSync(path.join(repo.state, asking), then, then);
    expect((await viewAt(page)).asking?.failed).toBe(true);

    expect((await postTo(page, '/ask', { close: true })).status).toBe(200);
    expect((await postTo(page, '/submit', { summary: '' })).status).toBe(400);
    expect((await postTo(page, '/comment', { file: 'login.ts', lines: [1, 1], text: 'Fix it.' })).status).toBe(200);
    expect((await postTo(page, '/submit', { summary: '' })).status).toBe(200);
    expect(lines((await repo.background('listen').ended).stdout).map(one => one['kind'])).toEqual(['submit']);
  });

  test('a newer listener takes over and the older one exits with 3; stopping the page ends it', async () => {
    started();
    const older = repo.background('listen');
    await new Promise(resolve => setTimeout(resolve, 700));
    const newer = repo.background('listen');

    expect((await older.ended).status).toBe(3);
    repo.run('stop');
    expect(lines((await newer.ended).stdout)).toEqual([{ kind: 'stopped' }]);
  });
});

describe('the review', () => {
  test('an older log’s questions and answers show nowhere, and a reply to one stays on its lines', async () => {
    const page = started();
    expect((await postTo(page, '/comment', { file: 'login.ts', lines: [1, 1], text: 'Mine.' })).status).toBe(200);
    const log = path.join(repo.state, fs.readdirSync(repo.state, { recursive: true }).map(String).find(one => one.endsWith('review.jsonl')) ?? '');
    const { place } = JSON.parse(fs.readFileSync(log, 'utf8')) as { place: unknown };
    const at = new Date().toISOString();
    const old = [
      { id: 'a1', at, kind: 'ask', text: 'Old question?', place },
      { id: 'a2', at, kind: 'answer', ask: 'a1', text: 'Old answer.' },
      { id: 'a3', at, kind: 'comment', by: 'you', text: 'A reply.', thread: 'a1' },
      { id: 'a4', at, kind: 'ask', text: 'Old question in a thread?', thread: 'a1' },
      { id: 'a5', at, kind: 'answer', ask: 'a4', text: 'Old answer in a thread.' },
    ];
    fs.appendFileSync(log, old.map(one => `${JSON.stringify(one)}\n`).join(''));
    expect((await viewAt(page)).threads.map(one => one.comments.map(said => said.body))).toEqual([['Mine.'], ['A reply.']]);
    expect(repo.run('comments', '--all').stdout).not.toContain('Old');
  });

  test("the AI's comments, colleagues' threads and the person's comments, replies and resolves go out at submit, and posted records where", async () => {
    const page = started('--pr', '212');
    expect(repo.record([{ file: 'login.ts', lines: [1, 1], body: '[AI] Everyone gets in.' }], 'comment').stdout).toMatch(/^Recorded 1 comment: [0-9a-f]{8}\.\n$/);
    expect(repo.record([THREAD], 'threads').stdout).toBe('Recorded 1 thread.\n');
    const ai = (await viewAt(page)).threads.find(one => !one.colleague);
    expect(ai?.comments[0]).toMatchObject({ by: 'ai', body: 'Everyone gets in.', pending: true });

    await postTo(page, '/comment', { comment: ai?.id, text: 'Everyone gets in; check the password.' });
    await postTo(page, '/comment', { thread: '1042', text: 'It should not.' });
    await postTo(page, '/resolve', { thread: '1042' });
    await postTo(page, '/comment', { file: 'app.ts', lines: [1, 1], text: 'Gone soon.' });
    const mine = (await viewAt(page)).threads.find(one => one.file === 'app.ts');
    expect((await postTo(page, '/comment', { comment: mine?.id, delete: true })).status).toBe(200);
    expect((await postTo(page, '/resolve', { thread: '1042' })).status).toBe(400);

    expect(lines(repo.run('comments').stdout)).toEqual([
      { kind: 'reply', id: expect.any(String) as unknown, by: 'you', thread: '1042', body: 'It should not.' },
      { kind: 'comment', id: ai?.id, by: 'ai', file: 'login.ts', lines: [1, 1], body: '[AI] Everyone gets in; check the password.' },
      { kind: 'resolve', thread: '1042' },
    ]);

    expect((await postTo(page, '/submit', { summary: 'No type.' })).status).toBe(400);
    expect((await postTo(page, '/submit', { type: 'request-changes', summary: 'Two things.' })).status).toBe(200);
    expect((await postTo(page, '/submit', { type: 'approve' })).status).toBe(400);
    expect((await postTo(page, '/comment', { comment: ai?.id, delete: true })).status).toBe(400);
    expect(lines(repo.run('comments').stdout)).toHaveLength(3);
    expect((await viewAt(page)).submitted).toMatchObject({ type: 'request-changes', summary: 'Two things.', comments: 2, posted: false });

    expect(repo.run('posted', '--address', 'https://example.test/review/1').stdout).toBe('Recorded that the review went to https://example.test/review/1.\n');
    expect((await viewAt(page)).submitted).toMatchObject({ posted: true, address: 'https://example.test/review/1' });
    expect(repo.run('comments').stdout).toBe('');
    expect(repo.run('posted').stderr).toContain('no review that is not posted');
  });

  test('your own change goes to the agent with its comments and no review type', async () => {
    const page = started();

    expect((await postTo(page, '/submit', { summary: '' })).status).toBe(400);
    expect((await postTo(page, '/comment', { file: 'login.ts', lines: [1, 1], text: 'Nit.' })).status).toBe(200);
    expect((await postTo(page, '/submit', { type: 'approve', summary: '' })).status).toBe(400);
    expect((await postTo(page, '/submit', { summary: 'Fix these.' })).status).toBe(200);
    const { submitted } = await viewAt(page);
    expect(submitted).toMatchObject({ summary: 'Fix these.', comments: 1 });
    expect(submitted).not.toHaveProperty('type');

    const { stdout } = await repo.background('listen').ended;
    expect(lines(stdout)).toEqual([{ kind: 'submit', id: expect.any(String) as unknown, summary: 'Fix these.' }]);
  });

  test('comments --all shows the AI comments the person deleted and what the AI first wrote in those they reworded', async () => {
    const page = started();
    repo.record(
      [
        { file: 'login.ts', lines: [1, 1], body: 'Kept.' },
        { file: 'login.ts', lines: [1, 1], body: 'Reworded.' },
        { file: 'app.ts', lines: [1, 1], body: 'Dropped.' },
      ],
      'comment',
    );
    const ids = Object.fromEntries(lines(repo.run('comments').stdout).map(one => [one.body as string, one.id as string]));
    expect((await postTo(page, '/comment', { comment: ids['[AI] Reworded.'], text: 'Said better.' })).status).toBe(200);
    expect((await postTo(page, '/comment', { comment: ids['[AI] Dropped.'], delete: true })).status).toBe(200);

    expect(lines(repo.run('comments').stdout).map(one => one.body)).toEqual(['[AI] Kept.', '[AI] Said better.']);
    expect(lines(repo.run('comments', '--all').stdout)).toEqual([
      expect.objectContaining({ body: '[AI] Kept.' }),
      expect.objectContaining({ body: '[AI] Said better.', wrote: '[AI] Reworded.' }),
      expect.objectContaining({ by: 'ai', file: 'app.ts', lines: [1, 1], body: '[AI] Dropped.', deleted: true }),
    ]);
  });

  test('a deleted comment never goes out and Undo puts it back as it was, until a submit makes the deletion final', async () => {
    const page = started();
    repo.record([{ file: 'login.ts', lines: [1, 1], body: 'Restored.' }, { file: 'app.ts', lines: [1, 1], body: 'Dropped.' }], 'comment');
    const ids = Object.fromEntries(lines(repo.run('comments').stdout).map(one => [one.body as string, one.id as string]));
    const restored = ids['[AI] Restored.'];
    const dropped = ids['[AI] Dropped.'];
    expect((await postTo(page, '/comment', { comment: restored, restore: true })).status).toBe(400);
    expect((await postTo(page, '/comment', { comment: restored, delete: true })).status).toBe(200);
    expect((await postTo(page, '/comment', { comment: dropped, delete: true })).status).toBe(200);

    // The page keeps the deleted comment in its thread, marked, to offer Undo; the session never sees it.
    const thread = (await viewAt(page)).threads.find(one => one.id === restored);
    expect(thread?.comments).toEqual([expect.objectContaining({ id: restored, body: 'Restored.', deleted: true })]);
    expect(thread?.comments[0]).not.toHaveProperty('pending');
    expect(repo.run('comments').stdout).toBe('');
    expect((await postTo(page, '/comment', { comment: restored, text: 'Edited.' })).status).toBe(400);
    expect((await postTo(page, '/comment', { thread: restored, text: 'A reply.' })).status).toBe(400);

    expect((await postTo(page, '/comment', { comment: restored, restore: true })).status).toBe(200);
    expect((await postTo(page, '/comment', { comment: restored, restore: true })).status).toBe(400);
    expect((await viewAt(page)).threads.find(one => one.id === restored)?.comments).toEqual([
      expect.objectContaining({ id: restored, by: 'ai', body: 'Restored.', pending: true }),
    ]);
    expect(lines(repo.run('comments').stdout)).toEqual([expect.objectContaining({ id: restored, file: 'login.ts', lines: [1, 1], body: '[AI] Restored.' })]);
    expect(lines(repo.run('comments', '--all').stdout)).toEqual([
      expect.objectContaining({ id: restored, body: '[AI] Restored.' }),
      expect.objectContaining({ id: dropped, body: '[AI] Dropped.', deleted: true }),
    ]);

    expect((await postTo(page, '/submit', { summary: 'Fix it.' })).status).toBe(200);
    const { stdout } = await repo.background('listen').ended;
    expect(lines(stdout)).toEqual([expect.objectContaining({ kind: 'submit', summary: 'Fix it.' })]);
    expect(lines(repo.run('comments').stdout).map(one => one.id)).toEqual([restored]);
    expect((await viewAt(page)).submitted).toMatchObject({ comments: 1 });
    expect((await postTo(page, '/comment', { comment: dropped, restore: true })).status).toBe(400);
    expect((await viewAt(page)).threads.some(one => one.id === dropped)).toBe(false);
  });

  test('before ready, the session counts as gone once its listen ran and none has been alive for 15 seconds', async () => {
    const page = started();
    const listener = path.join(repo.state, fs.readdirSync(repo.state).find(name => name.startsWith('shop-')) ?? '', 'branch-feature%2Flogin', 'listener.json');
    const ago = (seconds: number) => {
      const then = new Date(Date.now() - seconds * 1000);
      fs.utimesSync(listener, then, then);
    };
    expect((await viewAt(page)).sessionGone).toBe(false);

    const { child } = repo.background('listen');
    await until('listen starts', () => Promise.resolve(fs.existsSync(listener)));
    ago(20);
    expect((await viewAt(page)).sessionGone).toBe(false);

    child.kill('SIGKILL');
    await until('listen ends', () => Promise.resolve(child.exitCode !== null || child.signalCode !== null));
    ago(5);
    expect((await viewAt(page)).sessionGone).toBe(false);
    ago(20);
    expect((await viewAt(page)).sessionGone).toBe(true);

    repo.run('start');
    expect(fs.existsSync(listener)).toBe(false);
    expect((await viewAt(page)).sessionGone).toBe(false);

    // A listen from an older release records its pid only.
    fs.writeFileSync(listener, JSON.stringify({ state: 'listening', pid: process.pid }));
    ago(20);
    expect((await viewAt(page)).sessionGone).toBe(false);
  });

  test('a comment on the whole file stays on it while the file is in the change, prints with "subject": "file", and is refused for a file not in the change', async () => {
    const page = started('--pr', '212');
    expect(repo.record([{ file: 'login.ts', body: 'Name it for what it does.' }], 'comment').status).toBe(0);
    expect((await postTo(page, '/comment', { file: 'app.ts', text: 'Whole file.' })).status).toBe(200);
    expect(repo.record([{ file: 'other.ts', body: 'x' }], 'comment').stderr).toContain('no step changes other.ts');
    expect((await postTo(page, '/comment', { file: 'other.ts', text: 'x' })).status).toBe(400);
    expect((await postTo(page, '/ask', { file: 'app.ts', text: 'Why this file?', conversation: [] })).status).toBe(200);
    expect(lines((await repo.background('listen').ended).stdout)).toEqual([
      { kind: 'ask', id: expect.any(String) as unknown, text: 'Why this file?', file: 'app.ts', subject: 'file', thread: [], conversation: [] },
    ]);

    fs.writeFileSync(path.join(repo.dir, 'app.ts'), 'export const app = 3;\n');
    git(repo.dir, 'commit', '-am', 'More');
    repo.run('start');
    const { threads } = await viewAt(page);
    expect(threads.filter(one => !one.lines).map(one => [one.file, one.step])).toEqual([['login.ts', '1'], ['app.ts', '1']]);
    expect(lines(repo.run('comments').stdout)).toEqual([
      { kind: 'comment', id: expect.any(String) as unknown, by: 'ai', file: 'login.ts', subject: 'file', body: '[AI] Name it for what it does.' },
      { kind: 'comment', id: expect.any(String) as unknown, by: 'you', file: 'app.ts', subject: 'file', body: 'Whole file.' },
    ]);
  });

  test('on a pull request the person opened, the review goes out only as a comment', async () => {
    const page = started('--pr', '212', '--yours');
    repo.record([{ file: 'login.ts', lines: [1, 1], body: 'Check the user.' }], 'comment');

    expect((await postTo(page, '/submit', { type: 'approve', summary: 'Mine.' })).status).toBe(400);
    expect((await postTo(page, '/submit', { type: 'request-changes', summary: 'Mine.' })).status).toBe(400);
    expect((await postTo(page, '/submit', { type: 'comment', summary: 'Mine.' })).status).toBe(200);
    expect(await viewAt(page)).toMatchObject({ pr: { number: '212', yours: true } });
  });

  test('records each criterion with what its status shows, and refuses what does not fit', async () => {
    const page = started();
    const id = /: ([0-9a-f]{8})\./.exec(repo.record([{ file: 'login.ts', lines: [1, 1], body: 'Check the user.' }], 'comment').stdout)?.[1] ?? '';
    const criteria = [
      { text: 'Only users log in', status: 'partly', comment: id, missing: 'Anyone gets in.' },
      { text: 'Works offline', status: 'not-checked', reason: 'Needs the running app.' },
      { text: 'Exports login', status: 'met', file: 'login.ts', lines: [1, 1] },
    ];
    const refused = (criterion: Record<string, unknown>) => repo.record([criterion], 'criteria').stderr;

    expect(repo.record(criteria, 'criteria').stdout).toBe('Recorded 3 criteria.\n');
    expect(refused({ text: 'Logs in', status: 'done' })).toContain('status must be one of met, partly, not-met, not-checked');
    expect(refused({ text: 'Logs in', status: 'not-met', missing: 'Anyone gets in.' })).toContain(
      'criterion 1 is not-met: comment must be the id of your comment that closes the gap',
    );
    expect(refused({ text: 'Logs in', status: 'partly', comment: 'f00dcafe', missing: 'Anyone gets in.' })).toContain('comment must be the id');
    expect(refused({ text: 'Logs in', status: 'partly', comment: id })).toContain('criterion 1 is partly: it needs missing');
    expect(refused({ text: 'Logs in', status: 'met', file: 'login.ts' })).toContain('criterion 1 is met: it needs the file and lines');
    expect(refused({ text: 'Logs in', status: 'met', file: 'login.ts', lines: [5, 5] })).toContain("lines 5-5 of login.ts are not in a step's diff; its diff shows lines 1\n");
    expect(refused({ text: 'Logs in', status: 'not-checked' })).toContain('criterion 1 is not-checked: it needs a reason');
    expect(repo.record([{ file: 'login.ts', lines: [5, 5], body: 'x' }], 'comment').stderr).toContain('lines 5-5 of login.ts are not in its diff; its diff shows lines 1\n');
    expect(await viewAt(page)).toMatchObject({ criteria });
  });
});
