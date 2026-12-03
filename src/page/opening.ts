// The Opening: what the page shows until the session runs `walkthrough ready`, or the session gone before it did.
import { commitsBox, descriptionBox, foldBox } from './description';
import { attrs, el } from './dom';
import { deskScene } from './desk';
import { commandBox } from './end';
import { icon } from './icons';
import { plural, state } from './state';

export class Opening {
  readonly box = el('div', { className: 'opening' });
  private scene: ReturnType<typeof deskScene> | null = null;
  private drawn = '';

  update(): void {
    const { sessionGone, changedFiles, pr, description, commits } = state.view;
    const key = JSON.stringify([sessionGone, changedFiles, pr?.number, description, commits]);
    if (key === this.drawn) return;
    this.drawn = key;
    if (sessionGone) {
      this.scene?.stop();
      this.scene = null;
    } else this.scene ??= deskScene();
    const status = this.scene
      ? el(
          'div',
          { className: 'status-band' },
          this.scene.box,
          attrs(
            el(
              'div',
              { className: 'status-words' },
              el('h1', { className: 'opening-title' }, 'Preparing the walkthrough'),
              el('p', { className: 'opening-line' }, 'The AI is finishing its review, usually within a minute.'),
            ),
            { role: 'status' },
          ),
        )
      : this.failed();
    // Your own change has no description, and an empty one says so: the commits stand in for it.
    const text = [
      ...(description ? [descriptionBox(description)] : []),
      ...(commits.length && !description?.body.trim() ? [commitsBox(commits)] : []),
    ];
    this.box.replaceChildren(
      el(
        'div',
        { className: 'opening-columns' },
        el('div', { className: 'opening-reading' }, status, ...(text.length ? [el('div', { className: 'opening-text' }, ...text)] : [])),
        el('div', { className: 'opening-files' }, this.fileList()),
      ),
    );
  }

  /** Lets the scene go, once the walkthrough shows. */
  stop(): void {
    this.scene?.stop();
    this.scene = null;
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
    el('div', { className: 'summary-dock' }, el('span', { className: 'step-row summary-row still' }, icon('summary'), el('span', { className: 'step-name' }, 'Summary'), el('span', { className: 'file-count' }, '0'))),
  ];
}
