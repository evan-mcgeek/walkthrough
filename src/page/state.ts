// The view the page shows, what it sends, and what the modules that draw it share.
import type { Code } from '../walkthrough';
import type { CommentView, ThreadView, WalkthroughView } from '../review';
import type { Step } from '../walkthrough';
import { type PageName, post } from './dom';
import { colourCode } from './highlight';
import { renderComment, renderMarkdown } from './markdown';

/** A request that never reached the server asks it again at once, so a server gone shows as soon as polls show it. */
export const PAGE = { name: 'walkthrough', lost: () => {} } satisfies PageName;

export const state = {
  view: undefined as unknown as WalkthroughView,
  /** Redraws what changed; `own` when the change is what the person just did, which never waits behind the pill. */
  render: (() => {}) as (own: boolean) => void,
  /** Counts what the page sent, so a poll that left before an answer does not put back what it replaced. */
  sends: 0,
  /** Set when the page shows what the server never took, so the next poll fetches the view whole. */
  stale: false,
  /** Comments deleted on the pane shown, which keep their line with Undo until the pane swaps. */
  undoable: new Set<string>(),
};

export const phone = matchMedia('(max-width: 760px)');

/** The walkthrough's mode, from the session: self-review with no pull request, PR review with one, yours included. */
export const selfReview = () => !state.view.pr;

/** The words that differ by mode: self-review has no review on a code host, so none of GitHub's review words. */
export const words = () =>
  selfReview()
    ? { pending: 'To fix', summary: 'Fix list', finish: 'Fix list', finishShort: 'Fix list', goTo: 'Go to the fix list (G S)', goingOut: 'To fix', sent: 'Sent to the agent', empty: 'Nothing to fix. Comment on a line.', add: 'Add to fix list', added: 'Added to the fix list.' }
    : { pending: 'Pending', summary: 'Summary', finish: 'Finish review', finishShort: 'Finish', goTo: 'Go to the Summary (G S)', goingOut: 'Going out', sent: 'Sent', empty: 'No comments. Add one on a line.', add: 'Add comment', added: 'Added as a pending comment.' };

/** What the page sent last, so each send reaches the server after the one before it. */
let sending: Promise<unknown> = Promise.resolve();

/** Sends what the person did, in the order they did it, and shows the view the server answers with, unless a later send will. */
export async function send(route: string, body: Record<string, unknown>): Promise<boolean> {
  const mine = ++state.sends;
  const posted = sending.then(() => post(PAGE, route, body));
  sending = posted;
  const answer = await posted;
  if (!answer) {
    state.stale = true;
    return false;
  }
  const view = (await answer.json()) as WalkthroughView;
  if (mine !== state.sends) return true;
  state.view = view;
  state.render(true);
  return true;
}

/** The threads as the page shows them: a deleted comment only while it offers Undo, and no thread left with none. */
export const threads = (): ThreadView[] =>
  state.view.threads.flatMap(thread => {
    const comments = thread.comments.filter(one => !one.deleted || state.undoable.has(one.id));
    return comments.length === thread.comments.length ? [thread] : comments.length ? [{ ...thread, comments }] : [];
  });
export const live = (thread: ThreadView) => thread.comments.filter(one => !one.deleted);

export const allFiles = () => state.view.steps.flatMap(step => step.files);
export const stepOfFile = (file: string): Step | undefined => state.view.steps.find(step => step.files.includes(file));
export const pendingComments = () =>
  threads().flatMap(thread => thread.comments.filter(one => one.pending).map(comment => ({ thread, comment })));
export const sentComments = (review: string) =>
  threads().flatMap(thread => thread.comments.filter(one => one.review === review).map(comment => ({ thread, comment })));
export const threadsIn = (step: string, file: string) => threads().filter(one => one.step === step && one.file === file);
/** Threads whose lines changed, shown at the top of their file in the step that now changes it. */
export const outdatedIn = (step: string, file: string) => threads().filter(one => one.step === null && one.fileStep === step && one.file === file);
export const commentCount = (step: string, file: string) => [...threadsIn(step, file), ...outdatedIn(step, file)].reduce((sum, one) => sum + live(one).length, 0);
/** The step a thread shows in, at its lines or at the top of its file; none once its file left the change. */
export const threadStep = (thread: ThreadView) => thread.step ?? thread.fileStep;
export const unresolved = () => threads().filter(one => one.colleague && !one.resolved && threadStep(one) !== undefined);
export const notViewed = () => allFiles().filter(file => !state.view.viewed.includes(file));

/** Who started a thread, which its gutter mark and stripe tick show; none once all its comments are deleted. */
export const threadBy = (thread: ThreadView) => live(thread)[0]?.by;

export const plural = (count: number, one: string, many = `${one}s`) => `${String(count)} ${count === 1 ? one : many}`;
export const linesLabel = ([first, last]: [number, number]) => (first === last ? String(first) : `${String(first)}–${String(last)}`);
export const baseName = (file: string) => file.slice(file.lastIndexOf('/') + 1);

/** With `code`, the lines a comment is on, its suggestion block shows as a suggested change. */
export function markdown(text: string, className: string, code?: Code): HTMLElement {
  const box = document.createElement('div');
  box.className = `markdown ${className}`.trim();
  // Raw HTML in the text shows as text, and markdown-it drops script links, so this is safe to put in the page.
  box.innerHTML = code ? renderComment(text, code) : renderMarkdown(text);
  colourCode(box);
  return box;
}

const UNITS = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
] as const;
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'always' });

/** "now" within the last minute, else "2 days ago". */
export function ago(iso: string): string {
  const seconds = (Date.parse(iso) - Date.now()) / 1000;
  for (const [unit, size] of UNITS) if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  return 'now';
}

/** The lines a suggestion block on the thread replaces: none on a whole file or once outdated. */
export const suggestionCode = (thread: ThreadView) => (thread.lines && thread.step !== null ? thread.code : undefined);

export const goesOut = (comment: CommentView) => comment.by === 'ai' && (comment.pending === true || comment.review !== undefined);
