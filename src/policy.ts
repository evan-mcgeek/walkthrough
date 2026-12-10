// The person's review policy and a repo's own rules beside it, which the CLI only compares with the template and copies, byte for byte; the session reads them.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { currentRepo } from './change';
import { readInput } from './input';
import { makeInbox, stateDir } from './paths';

const TEMPLATE = path.join(import.meta.dirname, '..', 'skills', 'walkthrough', 'REVIEW.md');

const configDir = () => path.join(process.env['XDG_CONFIG_HOME'] || path.join(os.homedir(), '.config'), 'walkthrough');
const policyPath = () => path.join(configDir(), 'REVIEW.md');
const repoRulesPath = () => path.join(configDir(), 'repos', `${currentRepo(process.cwd())}.md`);

// Outside a repo there are none, and the policy still works.
function repoRules(): string | null {
  try {
    const rules = repoRulesPath();
    return fs.existsSync(rules) ? rules : null;
  } catch {
    return null;
  }
}

const read = (file: string) => fs.readFileSync(file);

// The sha256 of every template that ever shipped, current included, so an unchanged copy stays the template; a template change adds its hash.
const TEMPLATES = new Set([
  '04a602b5efc4cedc0336c7639cc560bc68f235c755eb6bc60d7289d274c0bc0f',
  '15dd307ab303cbcc4a36c384360e1f1e3f889492a484151f7776697cb1c7abf0',
  '17882fa4836cd26b1cc3772e80b262d559d3f5dd15b6449798961d3222a607c2',
  '26442e1d66028540ef4b778ed9edec79a2bab15ba84c543fa584a4d7d611d6fc',
  '2c3d45728f9fda9bb67b6d5bd546ce51d300a0de0d4e4fb820b31cfc7229d87e',
  '340047c4632fcd0e7f0b6ed4257a858080b2a791c96d155fc1e0ba5f0d5caa65',
  '407a443dbc1b85beedb76b2c9d910b508486f37bbb04c9d77804d35ec4d516e0',
  '4163ce63abffe0900e52c72a09ce9145acc5a9902141b6b84aeb323dc787756e',
  '44b36f903158e8452655817542e95335695b8abac7d437d9aa4be5aacec50ffb',
  '45ae6552e2e54e8b7f2382e1479a5a7fd868b1767b6ddcf490b9388c87110907',
  '6cd73d656df167adb620983b8a3984e2b03cf002c72f7a6b72147db3dcc22ac9',
  '6d6bc052d0bbc366e53760bffaa9de147a14ffb6643180f59ff3507d28724e02',
  '861b6dbfccfb2976660872d1ffa1357c0ac3d831ab8609dded6e2504f923a92c',
  '86b6daff264a624c939e9ef7e385ea4a698b0430698dbc84e9d3c1605e252a1f',
  '92c69616a59edfa307d9a8926543aa369d2134bd0aefd71a13ee10b828a96359',
  '9af98052435443bb10e4fca9dabe52f60de24564bf55ba7909423b37cd663303',
  '9f08ac1081cb9c42e8b0d6a2cf515f02b00fc338d0d90acb5284ee9648d7f813',
  'b1e132469f1ddd7e0510aeafb7838227ad910716f3e5749a089a44e7b73ca1fa',
  'c89e17025c15f4a8a307dfe9592ada903dbe8aa8d2853b04a4c591b8ad31c124',
  'cb297b6ef136a939ba2feeff2b2b8bfdb1f40198d734abbeb10b0aa229990e2e',
  'da354a418bf4ef499a80d0df61d80ffd38fa0b694c8e7d4e09129a7a38e52b07',
  'db5b3659a66f85035f2d88cd736295dee60a1e20e9a714c470a40af11b8eaef4',
  'df5a5d3a7e98aee41a73fe8e516a2d47da18cabe59001addb6eed4c081eb9e83',
  'e6d323edff72a83d70cc1cd901d1b1ec6d5a07530bd4d8f63194db09b8a23571',
  'f19c5bc5ed0114e350a43a510d0edbcdfa071fade96a6d0c1caace5cf192dccf',
  'f74fac0a569c470d0bbdc07d5fa375e6cb824e2090c50ce77163fe8201df686b',
  'fa351c4cb56f4fe0ad000357808efc82b9fcba626735b816258cc285d508487d',
]);

function stateOf(policy: string): 'none' | 'template' | 'earlier' | 'yours' {
  if (!fs.existsSync(policy)) return 'none';
  const bytes = read(policy);
  if (bytes.equals(read(TEMPLATE))) return 'template';
  return TEMPLATES.has(crypto.createHash('sha256').update(bytes).digest('hex')) ? 'earlier' : 'yours';
}

function status(): void {
  const policy = policyPath();
  const inbox = makeInbox(stateDir());
  const state = stateOf(policy);
  if (state === 'none') console.log(`none: there is no review policy at ${policy}, so the template applies.`);
  else if (state === 'template') console.log(`template: the review policy at ${policy} is the unchanged template.`);
  else if (state === 'earlier')
    console.log(`template: the review policy at ${policy} is an earlier unchanged template, so the current template applies.`);
  else console.log(`yours: the review policy at ${policy} is the person's own.`);
  const rules = repoRules();
  if (rules) console.log(`This repo has rules of its own at ${rules}; read them with walkthrough policy show --repo.`);
  console.log(`Write a new version to files in ${inbox} and save it with walkthrough policy save --file <file>.`);
}

function save(text: Buffer | string, what: string, to = policyPath()): void {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, text);
  console.log(`${what} ${to}.`);
}

const USAGE = 'usage: walkthrough policy [show [--repo] | init | save [--repo] --file <file>]';

export function policyCommand(args: string[]): void {
  const { positionals, values } = parseArgs({ args, allowPositionals: true, options: { file: { type: 'string' }, repo: { type: 'boolean' } } });
  const [action, ...rest] = positionals;
  if (rest.length > 0 || (values.repo && action !== 'show' && action !== 'save')) throw new Error(USAGE);
  if (values.repo) repoCommand(action, values.file);
  else if (action === undefined) status();
  else if (action === 'show') process.stdout.write(read(stateOf(policyPath()) === 'yours' ? policyPath() : TEMPLATE));
  else if (action === 'init') {
    if (fs.existsSync(policyPath())) throw new Error(`there is a review policy at ${policyPath()} already`);
    save(read(TEMPLATE), 'Copied the template to');
  } else if (action === 'save') {
    const text = readInput(values.file);
    if (!text.trim()) throw new Error('the review policy is empty; nothing was saved');
    save(text, 'Saved the review policy at');
  } else throw new Error(USAGE);
}

function repoCommand(action: string | undefined, file: string | undefined): void {
  const rules = repoRulesPath();
  if (action === 'show') {
    if (!fs.existsSync(rules)) throw new Error('this repo has no rules of its own');
    process.stdout.write(read(rules));
    return;
  }
  const text = readInput(file);
  if (!text.trim()) throw new Error('the rules are empty; nothing was saved');
  save(text, "Saved this repo's rules at", rules);
}
