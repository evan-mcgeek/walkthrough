// Saved walkthroughs are removed once git shows they are over, nothing changed in them for the days the person set, or when asked.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { currentRepo } from './change';
import { locked, readJson, readSavedJson, writeJson } from './json-files';
import { lastChanged } from './list';
import { stateDir } from './paths';
import { stopServer } from './server';
import { nameOf, readWalkthrough, targetName, type Walkthrough } from './walkthrough';
import { plural } from './words';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_KEEP_DAYS = 30;
const settings = () => path.join(stateDir(), 'settings.json');

/** Null keeps every walkthrough, as does a setting that cannot be read, since removing one cannot be undone. */
function keepDays(): number | null {
  try {
    const saved = readSavedJson(settings()) as { keepDays?: unknown } | null | undefined;
    if (saved === undefined) return DEFAULT_KEEP_DAYS;
    const days = saved?.keepDays;
    return typeof days === 'number' && Number.isInteger(days) && days > 0 ? days : null;
  } catch {
    return null;
  }
}

export function keep(args: string[]): string {
  const [days, ...rest] = args;
  if (rest.length > 0 || (days !== undefined && days !== 'forever' && !/^[1-9]\d{0,4}$/.test(days)))
    throw new Error('usage: walkthrough keep [<days> | forever]');
  if (days !== undefined) writeJson(settings(), { keepDays: days === 'forever' ? null : Number(days) });
  const kept = keepDays();
  return kept === null
    ? 'A walkthrough is kept until it is merged, its branch is gone or you remove it.'
    : `A walkthrough is removed ${plural(kept, 'day')} after its last change.`;
}

const gitStatus = (cwd: string, ...args: string[]) => spawnSync('git', args, { cwd, stdio: 'ignore' }).status;

function over(cwd: string, dir: string, walkthrough: Walkthrough, days: number | null): string | null {
  const { target, head } = walkthrough;
  if (walkthrough.kind === 'branch' && gitStatus(cwd, 'rev-parse', '--verify', '--quiet', `refs/heads/${walkthrough.branch}`) === 1)
    return 'its branch is gone';
  if (gitStatus(cwd, 'merge-base', '--is-ancestor', head, target) === 0) return `its head is merged into ${targetName(target)}`;
  if (days !== null && Date.now() - lastChanged(dir) > days * DAY_MS) return `nothing changed in it for ${plural(days, 'day')}`;
  return null;
}

async function remove(dir: string, name: string, why: string): Promise<string> {
  await stopServer(dir);
  fs.rmSync(dir, { recursive: true, force: true });
  return `Removed the walkthrough of ${name}: ${why}.`;
}

/** `started` is the folder of the walkthrough being started, which stays. */
export async function prune(cwd: string, started?: string): Promise<string[]> {
  const repoDir = path.join(stateDir(), currentRepo(cwd));
  const removed: string[] = [];
  const days = keepDays();
  if (!fs.existsSync(repoDir)) return removed;
  for (const entry of fs.readdirSync(repoDir, { withFileTypes: true, encoding: 'utf8' })) {
    const dir = path.join(repoDir, entry.name);
    const walkthrough = entry.isDirectory() && dir !== started ? readWalkthrough(dir) : null;
    const why = walkthrough && over(cwd, dir, walkthrough, days);
    if (walkthrough && why) removed.push(await remove(dir, nameOf(walkthrough), why));
  }
  return removed;
}

export async function pruneOne(dir: string, name: string): Promise<string> {
  if (!readWalkthrough(dir)) throw new Error(`there is no walkthrough of ${name}`);
  return remove(dir, name, 'asked to');
}

export async function pruneDaily(cwd: string, started: string): Promise<string[]> {
  const marker = path.join(stateDir(), currentRepo(cwd), 'last-prune.json');
  const due = await locked(marker, () => {
    const { at = '' } = readJson<{ at?: string }>(marker, {});
    if (Date.now() - Date.parse(at) < DAY_MS) return false;
    writeJson(marker, { at: new Date().toISOString() });
    return true;
  });
  return due ? prune(cwd, started) : [];
}
