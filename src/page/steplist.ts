// The step list: each step with its files, their Viewed marks and comment counts, then the Summary.
import { attrs, el } from './dom';
import { setViewed } from './files';
import { icon } from './icons';
import { animate, FADE_IN, tick } from './motion';
import { openingNav } from './opening';
import { baseName, commentCount, pendingComments, plural, selfReview, sentComments, state, words } from './state';
import { shownFiles } from './since';
import type { Reveal } from './summary';

export const stepAddress = (id: string) => `step-${id}`;

type NavFile = { file: string; row: HTMLElement; mark: HTMLElement; count: HTMLElement; shown: number };
type NavStep = { id: string; item: HTMLElement; row: HTMLElement; toggle: HTMLElement; meta: HTMLElement; files: NavFile[] };

/** Drawn again only when the steps change; Viewed, counts, folds and the current row change in place. */
export class StepList {
  private drawn = '';
  private steps: NavStep[] = [];
  /** Steps folded or opened by their chevron, kept while the page is open; the others are open only while you are on them. */
  private readonly folds = new Map<string, boolean>();
  private readonly pendingCount = el('span', { className: 'file-count' });
  private readonly summaryName = el('span', { className: 'step-name' });
  private readonly summaryRow: HTMLAnchorElement;
  private shownPending: number | undefined;
  /** The step or Summary you are on, or the Opening's phase while the steps are not shown. */
  private here = '';
  private waiting: string | null = null;

  /** `firstThread` is the first thread of a file in its step, as the page draws them. */
  constructor(
    private readonly nav: HTMLElement,
    private readonly go: (address: string) => void,
    private readonly reveal: (target: Reveal) => void,
    private readonly firstThread: (step: string, file: string) => string | undefined,
  ) {
    this.summaryRow = this.link('summary', 'step-row summary-row', icon('summary'), this.summaryName, this.pendingCount);
    this.summaryRow.dataset['key'] = 'summary';
  }

  /** `waiting` names the Opening's phase while the steps are not shown yet; `here` is the step id, or the Summary, you are on. */
  draw(waiting: string | null, here: string): void {
    this.waiting = waiting;
    this.here = here;
    if (waiting !== null) {
      if (waiting !== this.drawn) this.nav.replaceChildren(...openingNav());
      this.drawn = waiting;
      this.shownPending = undefined;
      return;
    }
    const { view } = state;
    const key = JSON.stringify(view.steps.map(step => [step.id, step.title, step.files, shownFiles(step)]));
    if (key !== this.drawn) {
      // Ready, the steps fill in where the placeholders were.
      if (this.drawn === 'preparing') animate(this.nav, 'nav-in', FADE_IN, { ms: 'base', curve: 'linear' });
      this.drawn = key;
      this.build();
    }
    for (const { id, item, row, toggle, meta, files } of this.steps) {
      if (here === id) row.setAttribute('aria-current', 'page');
      else row.removeAttribute('aria-current');
      const open = this.folds.get(id) ?? here === id;
      item.classList.toggle('open', open);
      const fold = open ? 'Hide files' : 'Show files';
      attrs(toggle, { 'aria-expanded': String(open), 'aria-label': fold, title: fold });
      const list = item.querySelector<HTMLElement>('.step-files');
      if (list) list.inert = !open;
      let viewed = 0;
      let comments = 0;
      for (const one of files) {
        const seen = view.viewed.includes(one.file);
        if (seen) viewed++;
        one.row.classList.toggle('viewed', seen);
        one.mark.setAttribute('aria-checked', String(seen));
        const count = commentCount(id, one.file);
        comments += count;
        if (count === one.shown) continue;
        one.count.hidden = count === 0;
        one.count.title = `${plural(count, 'comment')}: go to the first`;
        one.count.setAttribute('aria-label', `${plural(count, 'comment')} on ${baseName(one.file)}: go to the first`);
        one.count.lastChild?.replaceWith(String(count));
        if (one.shown > 0 && count > 0) tick(one.count);
        one.shown = count;
      }
      meta.hidden = open || files.length === 0;
      meta.replaceChildren(
        el('span', {}, viewed ? `${String(viewed)} of ${String(files.length)} viewed` : plural(files.length, 'file')),
        ...(comments ? [attrs(el('span', { className: 'file-count', title: plural(comments, 'comment') }, icon('message'), String(comments)), { role: 'img', 'aria-label': plural(comments, 'comment') })] : []),
      );
    }
    if (here === 'summary') this.summaryRow.setAttribute('aria-current', 'page');
    else this.summaryRow.removeAttribute('aria-current');
    // The fix list keeps its items once sent, as the agent is fixing them.
    const { submitted } = state.view;
    const pending = submitted && selfReview() ? sentComments(submitted.id).length : pendingComments().length;
    if (this.summaryName.textContent !== words().summary) this.summaryName.textContent = words().summary;
    if (pending !== this.shownPending) {
      this.pendingCount.textContent = String(pending);
      if (selfReview()) this.pendingCount.title = pending ? `${String(pending)} to fix` : 'Nothing to fix';
      if (this.shownPending !== undefined) tick(this.pendingCount);
      this.shownPending = pending;
    }
  }

  /** Moving to a step opens it, even one its chevron folded. */
  opened(id: string): void {
    if (this.folds.get(id) === false) this.folds.delete(id);
  }

  /** Puts the focus ring on the row of the file J, K and V act on. */
  markOn(file: string | null): void {
    for (const { files } of this.steps) for (const one of files) one.row.classList.toggle('on', one.file === file);
  }

  private link(address: string, className: string, ...children: (Node | string)[]): HTMLAnchorElement {
    const row = el('a', { className, href: `#${address}` }, ...children);
    row.onclick = event => {
      event.preventDefault();
      this.go(address);
    };
    return row;
  }

  /** A file's row: its Viewed checkbox, its name going to the file and its comment count going to the first comment. */
  private file(step: string, file: string, id: string): NavFile {
    const mark = attrs(el('button', { type: 'button', className: 'viewed-mark', title: 'Viewed' }, icon('ring'), icon('met')), {
      role: 'checkbox',
      'aria-label': 'Viewed',
      'aria-describedby': id,
    });
    mark.dataset['key'] = `mark:${file}`;
    mark.onclick = () => {
      setViewed(file, !state.view.viewed.includes(file));
    };
    const name = el('a', { className: 'file-name', id, href: `#${stepAddress(step)}`, title: file }, baseName(file));
    name.dataset['key'] = `file:${file}`;
    name.onclick = event => {
      event.preventDefault();
      this.reveal({ file });
    };
    const count = el('a', { className: 'file-count', href: `#${stepAddress(step)}`, hidden: true }, icon('message'), '');
    count.dataset['key'] = `count:${file}`;
    count.onclick = event => {
      event.preventDefault();
      const first = this.firstThread(step, file);
      if (first) this.reveal({ thread: first });
    };
    const row = el('div', { className: 'file-row' }, mark, name, count);
    row.dataset['file'] = file;
    return { file, row, mark, count, shown: -1 };
  }

  private build(): void {
    const { nav } = this;
    const focused = document.activeElement instanceof HTMLElement && nav.contains(document.activeElement) ? document.activeElement.dataset['key'] : undefined;
    const scrolled = nav.scrollTop;
    this.steps = state.view.steps.map((step, index) => {
      const row = this.link(stepAddress(step.id), 'step-row', el('span', { className: 'step-number' }, String(index + 1)), el('span', { className: 'step-name', title: step.title }, step.title));
      row.dataset['key'] = `step:${step.id}`;
      row.classList.toggle('quiet', shownFiles(step).length === 0);
      const files = shownFiles(step).map((file, at) => this.file(step.id, file, `nav-file-${String(index)}-${String(at)}`));
      const list = el('ul', { className: 'file-list', id: `nav-files-${String(index)}` }, ...files.map(one => el('li', {}, one.row)));
      const toggle = attrs(el('button', { type: 'button', className: 'icon-button step-toggle' }, icon('chevron-right')), { 'aria-controls': list.id });
      toggle.dataset['key'] = `fold:${step.id}`;
      toggle.onclick = () => {
        this.folds.set(step.id, !this.steps.find(one => one.id === step.id)?.item.classList.contains('open'));
        this.draw(this.waiting, this.here);
      };
      const meta = el('p', { className: 'step-meta' });
      const item = el('li', { className: 'step-item' }, el('div', { className: 'step-line' }, toggle, row), meta, el('div', { className: 'step-files' }, list));
      return { id: step.id, item, row, toggle, meta, files };
    });
    nav.replaceChildren(el('ol', { className: 'steps' }, ...this.steps.map(({ item }) => item)), el('div', { className: 'summary-dock' }, this.summaryRow));
    nav.scrollTop = scrolled;
    if (focused !== undefined) nav.querySelector<HTMLElement>(`[data-key="${CSS.escape(focused)}"]`)?.focus();
  }
}
