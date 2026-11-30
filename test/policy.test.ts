import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { inboxOf, makeRepo } from './helpers';

const TEMPLATE = fs.readFileSync(path.resolve(import.meta.dirname, '..', 'plugin', 'skills', 'walkthrough', 'REVIEW.md'), 'utf8');

const policyIn = (config: string) => path.join(config, 'walkthrough', 'REVIEW.md');

describe('walkthrough policy', () => {
  test('goes from none to the template to the person own, comparing and copying bytes only', () => {
    const config = fs.mkdtempSync(path.join(process.env['WALKTHROUGH_TEST_SANDBOX'] ?? '', 'config-'));
    const repo = makeRepo({ env: { XDG_CONFIG_HOME: config } });
    const policy = policyIn(config);

    const none = repo.run('policy');
    expect(none.stderr).toBe('');
    expect(none.stdout).toContain(`none: there is no review policy at ${policy}, so the template applies.`);
    expect(repo.run('policy', 'show').stdout).toBe(TEMPLATE);

    expect(repo.run('policy', 'init').stdout).toBe(`Copied the template to ${policy}.\n`);
    expect(fs.readFileSync(policy, 'utf8')).toBe(TEMPLATE);
    expect(repo.run('policy').stdout).toContain(`template: the review policy at ${policy} is the unchanged template.`);
    expect(repo.run('policy', 'init').stderr).toContain(`there is a review policy at ${policy} already`);

    const draft = path.join(inboxOf(none), 'REVIEW.md');
    fs.writeFileSync(draft, `${TEMPLATE}\n- One more rule.\n`);
    expect(repo.run('policy', 'save', '--file', draft).stdout).toBe(`Saved the review policy at ${policy}.\n`);
    expect(fs.existsSync(draft)).toBe(false);
    expect(repo.run('policy').stdout).toContain(`yours: the review policy at ${policy} is the person's own.`);
    expect(repo.run('policy', 'show').stdout).toBe(`${TEMPLATE}\n- One more rule.\n`);
  });

  test('a repo has rules of its own beside the policy, which stays as it is', () => {
    const config = fs.mkdtempSync(path.join(process.env['WALKTHROUGH_TEST_SANDBOX'] ?? '', 'config-'));
    const repo = makeRepo({ env: { XDG_CONFIG_HOME: config } });
    const other = path.join(fs.mkdtempSync(path.join(path.dirname(repo.dir), 'other-')), 'shop');
    fs.mkdirSync(other);
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: other });
    const before = repo.run('policy');
    expect(before.stdout).not.toContain('rules of its own');
    expect(repo.run('policy', 'show', '--repo').stderr).toContain('this repo has no rules of its own');

    const draft = path.join(inboxOf(before), 'repo.md');
    fs.writeFileSync(draft, '- Reviewer agent: shop-reviewer.\n');
    const saved = repo.run('policy', 'save', '--repo', '--file', draft);

    const file = /^Saved this repo's rules at (.+)\.$/m.exec(saved.stdout)?.[1] ?? '';
    expect(path.dirname(file)).toBe(path.join(config, 'walkthrough', 'repos'));
    expect(path.basename(file)).toMatch(/^shop-[0-9a-f]{8}\.md$/);
    expect(repo.run('policy', 'show', '--repo').stdout).toBe('- Reviewer agent: shop-reviewer.\n');
    expect(repo.run('policy', 'show').stdout).toBe(TEMPLATE);
    expect(repo.run('policy').stdout).toContain(`This repo has rules of its own at ${file}; read them with walkthrough policy show --repo.`);
    expect(repo.runIn(other, 'policy').stdout).not.toContain('rules of its own');
    expect(fs.existsSync(policyIn(config))).toBe(false);
  });

  test('--repo needs a repo and goes with show and save only, and the policy needs none', () => {
    const config = fs.mkdtempSync(path.join(process.env['WALKTHROUGH_TEST_SANDBOX'] ?? '', 'config-'));
    const repo = makeRepo({ env: { XDG_CONFIG_HOME: config } });
    const outside = fs.mkdtempSync(path.join(path.dirname(repo.dir), 'outside-'));
    const draft = path.join(inboxOf(repo.run('policy')), 'repo.md');
    fs.writeFileSync(draft, 'Rules.\n');

    expect(repo.runIn(outside, 'policy').status).toBe(0);
    expect(repo.runIn(outside, 'policy', 'save', '--repo', '--file', draft).status).toBe(1);
    expect(fs.existsSync(draft)).toBe(true);
    for (const args of [['--repo'], ['init', '--repo']]) expect(repo.run('policy', ...args).stderr).toContain('usage: walkthrough policy');
    fs.writeFileSync(draft, '  \n');
    expect(repo.run('policy', 'save', '--repo', '--file', draft).stderr).toContain('nothing was saved');
  });

  test('still takes a copied template for the template after a release changes it, and shows the new one', () => {
    const sandbox = process.env['WALKTHROUGH_TEST_SANDBOX'] ?? '';
    const config = fs.mkdtempSync(path.join(sandbox, 'config-'));
    const plugin = fs.mkdtempSync(path.join(sandbox, 'plugin-'));
    for (const folder of ['bin', 'dist', 'skills'])
      fs.cpSync(path.resolve(import.meta.dirname, '..', 'plugin', folder), path.join(plugin, folder), { recursive: true });
    const run = (...args: string[]) =>
      spawnSync(path.join(plugin, 'bin', 'walkthrough'), args, {
        cwd: sandbox,
        encoding: 'utf8',
        env: { ...process.env, XDG_CONFIG_HOME: config },
      });
    const policy = policyIn(config);
    run('policy', 'init');

    const released = `${TEMPLATE}\n- A rule from the next release.\n`;
    fs.writeFileSync(path.join(plugin, 'skills', 'walkthrough', 'REVIEW.md'), released);

    expect(run('policy').stdout).toContain(`template: the review policy at ${policy} is an earlier unchanged template`);
    expect(run('policy', 'show').stdout).toBe(released);
    expect(fs.readFileSync(policy, 'utf8')).toBe(TEMPLATE);
  });

  test('takes a copy of a template from an earlier release for the template', () => {
    const config = fs.mkdtempSync(path.join(process.env['WALKTHROUGH_TEST_SANDBOX'] ?? '', 'config-'));
    const repo = makeRepo({ env: { XDG_CONFIG_HOME: config } });
    const policy = policyIn(config);
    // The template before its last change.
    const earlier = execFileSync('git', ['cat-file', 'blob', '08f02cc564a237cadc52e26a0b90b7cb2b56cec0'], {
      cwd: import.meta.dirname,
    });
    fs.mkdirSync(path.dirname(policy), { recursive: true });
    fs.writeFileSync(policy, earlier);

    expect(repo.run('policy').stdout).toContain(`template: the review policy at ${policy} is an earlier unchanged template`);
    expect(repo.run('policy', 'show').stdout).toBe(TEMPLATE);
  });

  test('refuses to save an empty policy', () => {
    const config = fs.mkdtempSync(path.join(process.env['WALKTHROUGH_TEST_SANDBOX'] ?? '', 'config-'));
    const repo = makeRepo({ env: { XDG_CONFIG_HOME: config } });
    const empty = path.join(config, 'empty.md');
    fs.writeFileSync(empty, '\n');

    expect(repo.run('policy', 'save', '--file', empty).stderr).toContain('the review policy is empty');
    expect(fs.existsSync(policyIn(config))).toBe(false);
  });
});
