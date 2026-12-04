// A walkthrough's saved state: one folder per walkthrough under the state folder, written only by this CLI.
import path from 'node:path';
import type { Change, Source } from './change';
import type { Move } from './moves';
import { locked, readJson, readSavedJson, writeJson } from './json-files';
import { stateDir } from './paths';

/** The first and last line, numbered as in the file at the head. */
export type Lines = [number, number];
/** The lines of a place the diff shows, each as its number and text. */
export type Code = [number, string][];
/** Copied code: `from` is numbered as at the head; `inDiff` says whether the change's diff shows those lines. */
export type Copy = Move & { inDiff: boolean };
/** One of the lines the AI points the person to first: `start` to `end` of `file`, named in a few words. */
export type Look = { file: string; start: number; end: number; label: string };
export type Step = {
  id: string;
  title: string;
  explanation: string;
  files: string[];
  /** The one-line reason a generated or copied file arrives folded, by its path. */
  folded?: Record<string, string>;
  look: Look[];
  /** The author's screenshot of the change, kept in the walkthrough's folder by `name`, with the author's alt text. */
  screenshot?: { name: string; alt: string };
  diff: string;
  /** Runs of added lines that also stand elsewhere at the head, found when the steps are recorded. */
  copies?: Copy[];
};
export const CRITERION_STATUSES = ['met', 'partly', 'not-met', 'not-checked'] as const;
/** A gap links to the AI comment that closes it and says what is missing; met links to the lines that meet it; not checked says why. */
export type Criterion = {
  text: string;
  status: (typeof CRITERION_STATUSES)[number];
  comment?: string;
  missing?: string;
  file?: string;
  lines?: Lines;
  reason?: string;
};
export type Said = { author: string; at: string; body: string };
/** A colleague's thread already on the change, by the id the session gave it. */
export type Thread = Said & { id: string; file: string; lines?: Lines; resolved?: true; replies: Said[]; linesHash?: string; code?: Code };
export type Walkthrough = ({ kind: 'branch'; branch: string } | { kind: 'range'; label: string }) & {
  /** The revision the base was taken from; the head merged into it means the walkthrough is over. */
  target: string;
  /** Set for a pull request: the review goes out with Submit review, else to the agent. */
  /** `yours` when the person opened it: its author can only comment, so the page offers no review type. */
  pr?: { number: string; title: string; yours?: true };
  /** A pull request's description as its author wrote it, when they opened it; its body is empty when they wrote none. */
  description?: Said;
  base: string;
  head: string;
  /** Empty until the session records its steps. */
  steps: Step[];
  /** Changed files no step has since the head moved, until the steps are recorded again. */
  unplaced?: string[];
  /** The highest step id given out, so the id of a step gone is never given again. */
  lastStep?: number;
  /** False until the session runs `ready`; a walkthrough saved without it is ready. */
  ready?: boolean;
  /** The head it was last ready at, once the head moved, so the session can review only what came since. */
  reviewedAt?: string;
  /** Set once the page was opened in the browser. */
  opened?: true;
  criteria?: Criterion[];
  threads?: Thread[];
};

const file = (dir: string) => path.join(dir, 'walkthrough.json');

// Down to characters no shell expands, so the inbox paths the session passes match the plugin hook unquoted.
const encode = (name: string) =>
  encodeURIComponent(name).replace(/[!'()*~]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);

export function walkthroughDir(repo: string, source: Source): string {
  const name = `${source.kind}-${encode(nameOf(source))}`;
  if (Buffer.byteLength(name) > 255)
    throw new Error(`${nameOf(source)} is too long to name a walkthrough; pass a shorter --label`);
  return path.join(stateDir(), repo, name);
}

/** The folder releases up to 0.1.6 named a walkthrough, with a branch's `/` as `~`. */
export const earlierDir = (repo: string, source: Source) =>
  path.join(
    stateDir(),
    repo,
    source.kind === 'branch' ? `branch-${source.branch.replaceAll('/', '~')}` : `range-${encodeURIComponent(source.label)}`,
  );

/** The branch a walkthrough's folder is named after, in either naming; undefined for a range. */
export const branchOfDir = (dir: string) => {
  const name = path.basename(dir);
  if (!name.startsWith('branch-')) return undefined;
  const branch = name.slice('branch-'.length).replaceAll('~', '/');
  try {
    return decodeURIComponent(branch);
  } catch {
    return branch;
  }
};

/** A range's target is a commit when its base named no branch. */
const isCommit = (target: string) => /^[0-9a-f]{40,64}$/.test(target);
export const targetName = (target: string) => (isCommit(target) ? target.slice(0, 7) : target);

export const nameOf = (named: { kind: 'branch'; branch: string } | { kind: 'range'; label: string }) =>
  named.kind === 'branch' ? named.branch : named.label;

const EARLIER_FIELDS = ['kindLabel', 'commentHint', 'checking', 'checklist', 'lastChecklistItem', 'actions', 'hints', 'reviewing'];

/** A walkthrough saved by an earlier release keeps its place and ids, but its steps, in an older shape, are recorded again. */
function current(saved: Walkthrough | null): Walkthrough | null {
  if (!saved) return null;
  const upgraded = Object.fromEntries(Object.entries(saved).filter(([key]) => !EARLIER_FIELDS.includes(key))) as Walkthrough;
  if (!saved.steps.every(step => Array.isArray(step.look) && step.files.every(one => typeof one === 'string'))) upgraded.steps = [];
  return upgraded;
}

export const readWalkthrough = (dir: string) => current(readJson<Walkthrough | null>(file(dir), null));
// Before a write: a saved walkthrough taken for none would be started over, giving its step ids out again.
const savedWalkthrough = (dir: string) => current((readSavedJson(file(dir)) as Walkthrough | undefined) ?? null);

export function openWalkthrough(
  dir: string,
  source: Source,
  change: Change,
  /** Given to this start; left out, the one given before stays. */
  pr: Walkthrough['pr'],
  carry: (moved: Walkthrough) => Promise<{ steps: Step[]; unplaced: string[] }>,
): Promise<{ walkthrough: Walkthrough; opened: 'new' | 'resumed' | 'moved' }> {
  return locked(file(dir), async () => {
    const saved = savedWalkthrough(dir);
    const given = pr ? { pr } : {};
    if (saved?.head === change.head && saved.base === change.base) {
      // A branch tells when the change is merged, so a commit never takes its place.
      const target = isCommit(change.target) ? saved.target : change.target;
      if (target === saved.target && (!pr || JSON.stringify(saved.pr) === JSON.stringify(pr))) return { walkthrough: saved, opened: 'resumed' };
      const relabelled = { ...saved, ...given, target };
      writeJson(file(dir), relabelled);
      return { walkthrough: relabelled, opened: 'resumed' };
    }
    if (saved) {
      const reviewedAt = saved.ready === false ? saved.reviewedAt : saved.head;
      const moved: Walkthrough = { ...saved, ...given, target: change.target, base: change.base, head: change.head, ready: false };
      if (reviewedAt) moved.reviewedAt = reviewedAt;
      const { steps, unplaced } = await carry(moved);
      setSteps(moved, steps);
      // Before any steps, the page shows the session preparing them instead.
      if (saved.steps.length && unplaced.length) moved.unplaced = unplaced;
      writeJson(file(dir), moved);
      return { walkthrough: moved, opened: 'moved' };
    }
    const walkthrough: Walkthrough = {
      ...(source.kind === 'branch' ? { kind: 'branch', branch: source.branch } : { kind: 'range', label: source.label }),
      target: change.target,
      ...given,
      base: change.base,
      head: change.head,
      steps: [],
      ready: false,
    };
    writeJson(file(dir), walkthrough);
    return { walkthrough, opened: 'new' };
  });
}

export function updateWalkthrough<T>(dir: string, change: (walkthrough: Walkthrough) => T | Promise<T>): Promise<T> {
  return locked(file(dir), async () => {
    const walkthrough = savedWalkthrough(dir);
    if (!walkthrough) throw new Error('there is no such walkthrough yet; run walkthrough start first');
    const changed = await change(walkthrough);
    writeJson(file(dir), walkthrough);
    return changed;
  });
}

function setSteps(walkthrough: Walkthrough, steps: Step[]) {
  walkthrough.steps = steps;
  delete walkthrough.unplaced;
  walkthrough.lastStep = Math.max(walkthrough.lastStep ?? 0, ...steps.map(step => Number(step.id)));
}

export function recordSteps(dir: string, build: (walkthrough: Walkthrough) => Promise<Step[]>): Promise<Walkthrough> {
  return updateWalkthrough(dir, async walkthrough => {
    setSteps(walkthrough, await build(walkthrough));
    return walkthrough;
  });
}

/** Marks the review ready once every changed file is in a step; says whether the page was ever opened before. */
export function markReady(dir: string): Promise<boolean> {
  return updateWalkthrough(dir, walkthrough => {
    if (!walkthrough.steps.length) throw new Error('record the steps before the walkthrough is ready');
    const left = walkthrough.unplaced ?? [];
    if (left.length) throw new Error(`these files are in no step yet: ${left.join(', ')}; record the steps again with them`);
    walkthrough.ready = true;
    const opened = walkthrough.opened === true;
    walkthrough.opened = true;
    return opened;
  });
}

export const markOpened = (dir: string) =>
  updateWalkthrough(dir, walkthrough => {
    walkthrough.opened = true;
  });
