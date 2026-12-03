// Lines of a changed file, numbered as at the head; this checks only that they are in the change.
import crypto from 'node:crypto';
import { parseDiff } from './diff';
import { filled } from './input';
import type { Step, Walkthrough } from './walkthrough';

/** The first and last line, numbered as in the file at the head. */
export type Lines = [number, number];
/** The lines of a place the diff shows, each as its number and text. */
export type Code = [number, string][];
/** A file's lines, or with no lines the whole file; `linesHash` fingerprints the lines as they were when placed, so a place whose lines change is detached; `code` is those lines then. */
export type Place = { file: string } | { file: string; lines: Lines; linesHash: string; code?: Code };

export const isLines = (value: unknown): value is Lines =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every(line => Number.isInteger(line) && (line as number) >= 1) &&
  (value[0] as number) <= (value[1] as number);

// The page asks for every place on each poll; a step read from disk is parsed once per read.
const parsed = new WeakMap<Step, ReturnType<typeof parseDiff>>();

export function shownLines(step: Step, file: string): Map<number, string> | null {
  const files = parsed.get(step) ?? parseDiff(step.diff);
  parsed.set(step, files);
  const shown = files.find(one => one.newName === file);
  if (!shown) return null;
  const lines = shown.blocks.flatMap(block => block.lines);
  return new Map(lines.flatMap(line => (line.newNumber === undefined ? [] : [[line.newNumber, line.content.slice(1)]])));
}

/** The lines a diff shows, as "; its diff shows lines 17-23, 38-45", so a refused range names the ones to pick from. */
export function shownIn(shown: Map<number, string> | null): string {
  const runs: [number, number][] = [];
  for (const line of [...(shown?.keys() ?? [])].sort((one, other) => one - other)) {
    const last = runs.at(-1);
    if (last && line === last[1] + 1) last[1] = line;
    else runs.push([line, line]);
  }
  if (!runs.length) return '';
  return `; its diff shows lines ${runs.map(([first, last]) => (first === last ? String(first) : `${String(first)}-${String(last)}`)).join(', ')}`;
}

const codeOf = (shown: Map<number, string>, [first, last]: Lines): Code => [...shown].filter(([number]) => number >= first && number <= last);
const hashOf = (shown: Map<number, string>, lines: Lines) =>
  crypto
    .createHash('sha256')
    .update(JSON.stringify(codeOf(shown, lines).map(([, line]) => line)))
    .digest('hex')
    .slice(0, 16);

const stepOf = ({ steps }: Walkthrough, file: string) => steps.find(one => one.files.includes(file));

/** The lines as the diff of the step that changes the file shows them at the head. */
export function codeAt(walkthrough: Walkthrough, file: string, lines: Lines): Code {
  const found = stepOf(walkthrough, file);
  const shown = found && shownLines(found, file);
  return shown ? codeOf(shown, lines) : [];
}

/** The step that changes the file now, if any. */
export const stepOfFile = (walkthrough: Walkthrough, file: string) => stepOf(walkthrough, file)?.id;

/** The step a place shows in, or null once its file left the change or its lines changed. */
export function anchorOf(walkthrough: Walkthrough, place: Place): string | null {
  const found = stepOf(walkthrough, place.file);
  if (!('lines' in place)) return found?.id ?? null;
  const { file, lines, linesHash } = place;
  const shown = found && shownLines(found, file);
  if (!found || !shown?.has(lines[0]) || !shown.has(lines[1])) return null;
  return hashOf(shown, lines) === linesHash ? found.id : null;
}

export function placeIn(walkthrough: Walkthrough | null, { file, lines }: Record<string, unknown>): Place {
  if (!filled(file)) throw new Error('a comment needs a file');
  const found = walkthrough && stepOf(walkthrough, file);
  if (lines === undefined) {
    if (!found) throw new Error(`no step changes ${file}`);
    return { file };
  }
  if (!isLines(lines)) throw new Error('lines must be [first, last], or left out for the whole file');
  const shown = found && shownLines(found, file);
  if (!shown) throw new Error(`no step changes ${file}`);
  const [first, last] = lines;
  if (!shown.has(first) || !shown.has(last)) throw new Error(`lines ${String(first)}-${String(last)} of ${file} are not in its diff${shownIn(shown)}`);
  return { file, lines: [first, last], linesHash: hashOf(shown, [first, last]), code: codeOf(shown, [first, last]) };
}
