// The Opening: what the page shows until you start the walkthrough, ready or not yet, or the session gone before it was ready.
import { commitsBox, descriptionBox, foldBox } from './description';
import { attrs, el } from './dom';
import { deskScene, turnScene } from './desk';
import { commandBox } from './end';
import { icon } from './icons';
import { animate, FADE_IN, fadeOut } from './motion';
import { plural, state, words } from './state';

type Status = { box: HTMLElement; ready: () => void; stop: () => void };

export class Opening {
  readonly box = el('div', { className: 'opening' });
  /** Whether the status is on screen; the pill stands in for it while it is not. */
  statusShown = true;
  private readonly reading = el('div', { className: 'opening-reading' });
  private readonly files = el('div', { className: 'opening-files' });
  private status: Status | null = null;
  private readonly seen = new IntersectionObserver(([entry]) => {
    this.statusShown = !!entry?.isIntersecting;
    this.moved();
  });
  private drawn = '';

  /** `start` opens the walkthrough; `moved` hears when the status leaves the screen or comes back. */
  constructor(
    private readonly start: () => void,
    private readonly moved: () => void,
  ) {
    this.box.append(el('div', { className: 'opening-columns' }, this.reading, this.files));
  }

  update(): void {
    const { sessionGone, changedFiles, pr, description, commits, ready } = state.view;
    const key = JSON.stringify([sessionGone, changedFiles, pr?.number, description, commits]);
    if (key !== this.drawn) {
      this.drawn = key;
      if (sessionGone) this.stop();
      // The status stays in the page while the rest is drawn again, so its scene plays on.
      const status = sessionGone ? this.failed() : (this.status ??= this.band()).box;
      if (this.reading.firstElementChild !== status) this.reading.replaceChildren(status);
      while (status.nextSibling) status.nextSibling.remove();
      // Your own change has no description, and an empty one says so: the commits stand in for it.
      const text = [
        ...(description ? [descriptionBox(description)] : []),
        ...(commits.length && !description?.body.trim() ? [commitsBox(commits)] : []),
      ];
      if (text.length) this.reading.append(el('div', { className: 'opening-text' }, ...text));
      this.files.replaceChildren(this.fileList());
    }
    if (ready) this.status?.ready();
  }

  /** Lets the scenes go, once the walkthrough shows. */
  stop(): void {
    this.status?.stop();
    this.status = null;
    this.seen.disconnect();
    this.statusShown = true;
  }

  /** The scene beside the title and its line; ready, Your turn beside "The walkthrough is ready" and Start review, at one height. */
  private band(): Status {
    const desk = deskScene();
    let turn: ReturnType<typeof turnScene> | null = null;
    const title = el('span', {}, 'Preparing the walkthrough');
    // Each slot holds both of its states, the one not shown hidden, so the status keeps its height when it changes.
    const sizer = el('span', { className: 'off' }, 'The walkthrough is ready');
    const line = el('p', { className: 'opening-line' }, 'The AI is finishing its review, usually within a minute.');
    const button = el('button', { type: 'button', className: 'btn primary start-review', onclick: this.start }, 'Start review', icon('chevron-right'));
    const go = el('p', { className: 'status-go off' }, button);
    const scenes = el('div', { className: 'status-scene' }, desk.box);
    const words = el(
      'div',
      { className: 'status-words' },
      attrs(el('div', { className: 'status-live' }, el('h1', { className: 'opening-title status-swap' }, title, sizer)), { role: 'status' }),
      el('div', { className: 'status-swap' }, line, go),
    );
    this.seen.observe(words);
    return {
      box: el('div', { className: 'status-band' }, scenes, words),
      ready: () => {
        if (turn) return;
        turn = turnScene();
        scenes.append(turn.box);
        // The scene crossfades to Your turn; the words change in place.
        animate(turn.box, 'scene-in', FADE_IN, { ms: 'base', curve: 'linear' });
        fadeOut(desk.box, 'base', desk.stop);
        title.textContent = 'The walkthrough is ready';
        sizer.textContent = 'Preparing the walkthrough';
        line.classList.add('off');
        go.classList.remove('off');
        animate(words, 'words-in', FADE_IN, { ms: 'base', curve: 'linear' });
      },
      stop: () => {
        desk.stop();
        turn?.stop();
      },
    };
  }

  private failed(): HTMLElement {
    return attrs(
      el(
        'div',
        { className: 'opening-failed' },
        icon('not-met'),
        el(
          'div',
          {},
          el('h1', { className: 'opening-title' }, 'The AI couldn’t prepare the walkthrough'),
          el('p', { className: 'opening-line' }, 'It stopped before the review was done. Nothing was posted.'),
          el('p', { className: 'end-line opening-lead' }, 'Start it over in your agent:'),
          commandBox(),
        ),
      ),
      { role: 'status' },
    );
  }

  private fileList(): HTMLElement {
    const { changedFiles } = state.view;
    const sum = (key: 'additions' | 'deletions') => changedFiles.reduce((total, one) => total + (one[key] ?? 0), 0);
    return foldBox(
      'changed files',
      [
        el('span', { className: 'box-label' }, plural(changedFiles.length, 'changed file')),
        el('span', { className: 'changed-total' }, `+${String(sum('additions'))} −${String(sum('deletions'))}`),
      ],
      el(
        'ul',
        {},
        ...changedFiles.map(({ path, additions, deletions }) =>
          el(
            'li',
            {},
            el('span', { className: 'changed-path', title: path }, path),
            ...(additions === undefined
              ? []
              : [el('span', { className: 'changed-stat' }, el('span', { className: 'added' }, `+${String(additions)}`), ' ', el('span', { className: 'deleted' }, `−${String(deletions ?? 0)}`))]),
          ),
        ),
      ),
      'changed-files',
    );
  }
}

const PLACEHOLDERS = [
  ['w70', 'w45', 'w35'],
  ['w55', 'w40', 'w50'],
  ['w80', 'w30', 'w45'],
];

/** The step list while there are no steps to show: one line, three quiet rows unless the session is gone, and the Summary. */
export function openingNav(): Node[] {
  const gone = state.view.sessionGone;
  const rows = gone
    ? []
    : PLACEHOLDERS.map(([step = '', ...files]) =>
        el(
          'li',
          { className: 'step-placeholder' },
          el('span', { className: 'step-row' }, el('span', { className: 'step-number' }), el('span', { className: `placeholder-bar ${step}` })),
          el('ul', { className: 'file-list' }, ...files.map(width => el('li', {}, el('span', { className: `placeholder-bar ${width}` })))),
        ),
      );
  return [
    el('p', { className: 'steps-note' }, gone ? 'No steps yet.' : 'Steps appear here when the AI is done.'),
    attrs(el('ol', { className: 'steps' }, ...rows), { 'aria-hidden': 'true' }),
    el('div', { className: 'summary-dock' }, el('span', { className: 'step-row summary-row still' }, icon('summary'), el('span', { className: 'step-name' }, words().summary), el('span', { className: 'file-count' }, '0'))),
  ];
}
