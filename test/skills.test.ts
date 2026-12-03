import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const SKILLS = path.resolve(import.meta.dirname, '..', 'plugin', 'skills');
const skill = (name: string) => fs.readFileSync(path.join(SKILLS, name, 'SKILL.md'), 'utf8');
const SHARED = '\n## Walking through\n';
const shared = (text: string) => (text.includes(SHARED) ? text.slice(text.indexOf(SHARED)) : '');

// A plugin skill reading a shared file asks the person each time, so each skill carries the shared procedure itself.
describe('the skills', () => {
  test('/walkthrough and /walkthrough:pr share their procedure from "Walking through" on, word for word', () => {
    const own = skill('walkthrough');
    const requested = skill('pr');

    expect(shared(own)).toContain('## Listening for the page');
    expect(shared(requested)).toBe(shared(own));
  });

  test('only /walkthrough:pr starts a pull request, and each reads only its own part of the policy', () => {
    expect(skill('walkthrough')).not.toContain('--pr <number>');
    expect(skill('walkthrough')).toContain('"Shared rules" and "My change"');
    expect(skill('pr')).toContain('--pr <number>');
    expect(skill('walkthrough')).not.toContain('walkthrough description');
    expect(skill('pr')).toContain('walkthrough description --file <file>');
    expect(skill('pr')).toContain('"Shared rules" and "Someone else\'s change"');
  });

  test('/walkthrough:init holds the policy interview and the voice offer, and the review skills send the person there', () => {
    const init = skill('init');

    for (const text of [
      'walkthrough policy init',
      'walkthrough policy save --file <file>',
      '"Your [AI] comments go out under your name; the voice plugin makes them read like you. Want it?"',
      '"Write the comments that go out in my voice, from my VOICE.md."',
      '"Never offer the voice plugin."',
      '`claude plugin marketplace add evan-mcgeek/skills`',
      '`claude plugin install voice@evan-mcgeek-skills`',
    ])
      expect(init).toContain(text);
    for (const name of ['walkthrough', 'pr']) {
      expect(skill(name)).not.toContain('walkthrough policy init');
      expect(skill(name)).toContain('invoke `/walkthrough:init`');
    }
  });

  test('init and the review skills ask first for the person\'s own agent or rules, with the same answers', () => {
    for (const name of ['init', 'walkthrough', 'pr'])
      for (const text of ['"Do you already have a review agent or review rules?"', '"Yes, use mine"', '"No, set it up with me"', '"No, use the defaults"'])
        expect(skill(name), name).toContain(text);
    expect(skill('init')).toContain('"My own rules are at `<path>`; where they and this policy disagree, they win."');
  });

  test('the review skills ask for extra context, No first, and keep it off the page', () => {
    for (const name of ['walkthrough', 'pr']) {
      expect(skill(name), name).toContain('"Any extra context for the reviewers?", with "No" first and then "Yes"');
      expect(skill(name), name).toContain('Never quote it on the page or in a comment');
      expect(skill(name), name).toContain('Leave out opinions on the code');
    }
    expect(fs.readFileSync(path.join(SKILLS, 'walkthrough', 'REVIEW.md'), 'utf8')).toContain('this policy and the extra context I gave.');
  });

  test('the review skills follow a repo\'s own rules, and init saves them', () => {
    for (const name of ['walkthrough', 'pr']) expect(skill(name), name).toContain('`walkthrough policy show --repo`');
    expect(skill('init')).toContain('`walkthrough policy save --repo --file <file>`');
  });

  test('the policy template has the Reviewer agent line and the heading init changes', () => {
    const template = fs.readFileSync(path.join(SKILLS, 'walkthrough', 'REVIEW.md'), 'utf8');

    expect(template).toContain('- Reviewer agent: none.');
    expect(template).toContain('\n## Shared rules\n');
  });

  test('/walkthrough:pr starts from the base branch by name, so a merged pull request can be told', () => {
    expect(skill('pr')).toContain('`--base` is the base branch by its remote-tracking name');
  });

  test('/walkthrough:list opens the list, and removes only after the person agrees', () => {
    const list = skill('list');

    for (const text of ['`walkthrough list`', '`walkthrough list --print`', "`walkthrough prune '<id>'`", '`walkthrough keep <days>`', 'your question tool'])
      expect(list).toContain(text);
  });

  test('the policy template has the parts the skills name', () => {
    const template = fs.readFileSync(path.join(SKILLS, 'walkthrough', 'REVIEW.md'), 'utf8');
    const parts = [...template.matchAll(/^## (.+)$/gm)].map(match => match[1]);

    expect(parts).toEqual(['Shared rules', 'My change', "Someone else's change"]);
  });
});
