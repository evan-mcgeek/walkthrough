// What the change is for, as its author wrote it: a pull request's description, or the commits that stand in for one, and the boxes that hold them.
import type { Commit } from '../change';
import type { Said } from '../walkthrough';
import { el } from './dom';
import { colourCode } from './highlight';
import { icon } from './icons';
import { renderDescription } from './markdown';
import { ago } from './state';
import { avatar } from './threads';

/** The boxes folded while the page is open. */
const folded = new Set<string>();

/** A bordered box whose header row, the whole of it a button, folds its content in place; `id` keeps the fold while the page is open. */
export function foldBox(id: string, label: Node[], content: HTMLElement, className = ''): HTMLElement {
  const head = el('button', { type: 'button', className: 'box-head fold-head' }, icon('chevron-right'), ...label);
  const body = el('div', { className: 'fold-body' }, el('div', { className: 'fold-inner' }, content));
  const box = el('section', { className: `headed-box ${className}`.trim() }, el('h2', { className: 'fold-title' }, head), body);
  const show = () => {
    const closed = folded.has(id);
    box.classList.toggle('closed', closed);
    head.setAttribute('aria-expanded', String(!closed));
    body.inert = closed;
  };
  head.onclick = () => {
    if (!folded.delete(id)) folded.add(id);
    show();
  };
  show();
  return box;
}

/** "Description", the author's avatar and handle, and when they opened it: the description box's header, and the row it folds to in step 1. */
export const descriptionHead = ({ author, at }: Said, label: 'h2' | 'span' = 'span'): Node[] => [
  el(label, { className: 'box-label' }, 'Description'),
  avatar({ by: 'colleague', author }),
  el('span', { className: 'box-author' }, author),
  el('time', { className: 'box-time', dateTime: at, title: new Date(at).toLocaleString() }, ago(at)),
];

/** The author's Markdown as GitHub renders it, or GitHub's words when they wrote none. */
export function descriptionBody(body: string): HTMLElement {
  if (!body.trim()) return el('p', { className: 'description-empty' }, 'No description provided.');
  const box = el('div', { className: 'markdown description-body' });
  // Raw HTML shows as text and images as their alt text, so this is safe to put in the page.
  box.innerHTML = renderDescription(body);
  colourCode(box);
  return box;
}

export const descriptionBox = (description: Said): HTMLElement =>
  el(
    'section',
    { className: 'headed-box description-box' },
    el('div', { className: 'box-head' }, ...descriptionHead(description, 'h2')),
    el('div', { className: 'box-body' }, descriptionBody(description.body)),
  );

/** One row per commit, oldest first: its subject and short SHA. */
export const commitList = (commits: Commit[]): HTMLElement =>
  el('ul', { className: 'commit-list' }, ...commits.map(({ sha, subject }) => el('li', {}, el('span', { className: 'commit-subject' }, subject), el('span', { className: 'commit-sha' }, sha))));

export const commitsLabel = (commits: Commit[]): Node[] => [el('span', { className: 'box-label' }, 'Commits'), el('span', { className: 'counter' }, String(commits.length))];

export const commitsBox = (commits: Commit[]): HTMLElement => foldBox('commits', commitsLabel(commits), commitList(commits), 'commits-box');
