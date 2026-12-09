// Ask AI in self-review: a conversation of its own on the lines, which the page holds; nothing in it is kept unless its proposal is added.
import type { Answer, Said } from '../review';
import { attrs, el } from './dom';
import { icon } from './icons';
import { animate, FADE_IN, fadeAway, flash, scrollPane } from './motion';
import { baseName, linesLabel, markdown, phone, send, state, threads, words } from './state';
import { avatar } from './threads';

/** What the conversation is on: a thread, or picked lines, or a whole file with none. */
export type Asked = { thread: string } | { file: string; lines?: [number, number] };

/** A question and what came back: `id` once the server took it, then the answer, or `failed`. */
type Exchange = { question: string; id?: string; answer?: Answer; failed?: true; added?: string; rows: { question: HTMLElement; answer: HTMLElement }; drawn?: string };

/** Set by the page: `look` goes to the lines the conversation is on; `ended` lets go of the lines it was asked on. */
export const asking: { look: (where: { thread?: string; file?: string; lines?: [number, number] }) => void; ended: () => void } = { look: () => {}, ended: () => {} };

let open: Conversation | null = null;

/** Opens the conversation on `asked` in `step`, asking `question` at once when there is one; one conversation at a time. */
export function converse(asked: Asked, step: string, question = ''): void {
  open?.close(false);
  open = new Conversation(asked, step);
  if (question.trim()) void open.ask(question.trim());
  else open.focusField();
}

/** Follows the page: closes on leaving the step or once what it is on is gone, else stays under its lines and takes answers. */
export function followConversation(step: string | null): void {
  if (!open) return;
  if (open.step !== step || !open.place()) open.close(false);
  else open.update();
}

export const conversationOpen = () => !!open;

/** Esc, a click outside, or the page ending: nothing that was not added is kept. */
export function closeConversation(refocus: boolean): void {
  open?.close(refocus);
}

export const conversationOn = (thread: string) => !!open && 'thread' in open.asked && open.asked.thread === thread;
export const askingLines = () => (open && !('thread' in open.asked) ? open.asked : null);

const GAP = 6;
const WIDTH = 460;

class Conversation {
  readonly box: HTMLElement;
  private readonly list = el('div', { className: 'ask-list' });
  private readonly foot = el('div', { className: 'ask-foot' });
  private readonly scrim = el('div', { className: 'ask-scrim' });
  private readonly exchanges: Exchange[] = [];
  /** The thread a proposal started on the picked lines, which later questions are asked in. */
  private startedThread: string | undefined;
  private drawnFoot = '';

  constructor(
    readonly asked: Asked,
    readonly step: string,
  ) {
    const where = this.where();
    const label = where.lines ? `${baseName(where.file)}:${linesLabel(where.lines)}` : baseName(where.file);
    const link = el('button', { type: 'button', className: 'ask-lines', title: where.file }, label);
    link.onclick = () => {
      asking.look('thread' in asked ? { thread: asked.thread } : { file: where.file, ...(where.lines && { lines: where.lines }) });
    };
    const close = attrs(el('button', { type: 'button', className: 'icon-button ask-close', title: 'Close (Esc)' }, icon('close')), { 'aria-label': 'Close' });
    close.onclick = () => {
      this.close(true);
    };
    const name = where.lines ? `Ask AI about ${where.file} ${where.lines[0] === where.lines[1] ? 'line' : 'lines'} ${linesLabel(where.lines)}` : `Ask AI about ${where.file}`;
    this.box = attrs(el('section', { className: 'ask-box' }, el('div', { className: 'ask-head' }, icon('ask'), el('strong', {}, 'Ask AI'), link, el('span', { className: 'spacer' }), close), this.list, this.foot), {
      role: 'dialog',
      'aria-label': name,
    });
    attrs(this.list, { 'aria-live': 'polite' });
    this.box.onkeydown = event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      this.close(true);
    };
    this.drawFoot();
    if (phone.matches) document.body.append(this.scrim, this.box);
    else document.getElementById('main')?.append(this.box);
    this.box.classList.toggle('sheet', phone.matches);
    this.place();
    this.inView();
    for (const one of [this.box, ...(phone.matches ? [this.scrim] : [])]) animate(one, 'menu-in', FADE_IN, { ms: 'base', curve: 'linear' });
  }

  /** The file and lines it is on, which the header names. */
  private where(): { file: string; lines?: [number, number] } {
    if (!('thread' in this.asked)) return this.asked;
    const { thread } = this.asked;
    const found = threads().find(one => one.id === thread);
    return { file: found?.file ?? '', ...(found?.lines && { lines: found.lines }) };
  }

  /** What a question is asked on: the thread a proposal started on picked lines, once there is one. */
  private target(): Asked {
    const started = this.startedThread;
    return started && threads().some(one => one.id === started && one.comments.some(comment => !comment.deleted)) ? { thread: started } : this.asked;
  }

  /** What the popover hangs under, the right edge it aligns to, and the lines it is on, which the sheet keeps in view. */
  private anchor(): { element: HTMLElement; right: number; lines?: HTMLElement } | null {
    const pane = [...document.querySelectorAll<HTMLElement>('.content > :not([inert])')].at(0);
    if (!pane) return null;
    const asked = this.target();
    if ('thread' in asked) {
      const thread = pane.querySelector<HTMLElement>(`.thread[data-thread="${CSS.escape(asked.thread)}"]`);
      return thread?.offsetParent ? { element: thread, right: thread.getBoundingClientRect().right } : null;
    }
    const file = pane.querySelector<HTMLElement>(`.file[data-file="${CSS.escape(asked.file)}"]`);
    if (!file) return null;
    if (!asked.lines) {
      const band = file.querySelector<HTMLElement>('.file-threads:not([hidden])');
      const element = band ?? file.querySelector<HTMLElement>('.file-header');
      return element?.offsetParent ? { element, right: file.getBoundingClientRect().right - 16 } : null;
    }
    const lines = file.querySelector<HTMLElement>(`tr[data-line="${String(asked.lines[1])}"]`);
    if (!lines?.offsetParent) return null;
    let row = lines;
    const box = row.getBoundingClientRect();
    // Under the threads that already hang from the line, right-aligned where a thread's box ends.
    while (row.nextElementSibling instanceof HTMLElement && row.nextElementSibling.classList.contains('thread-row')) row = row.nextElementSibling;
    return { element: row, right: Math.min(box.left + 60 + 760, box.right - 16), lines };
  }

  /** Puts the popover under what it is on; false once that is gone. At phone width the sheet stays at the bottom. */
  place(): boolean {
    const found = this.anchor();
    if (!found) return false;
    for (const pressed of document.querySelectorAll('.ask.pressed')) pressed.classList.remove('pressed');
    if ('thread' in this.target()) found.element.querySelector('.thread-foot .ask')?.classList.add('pressed');
    if (phone.matches) return true;
    const main = this.box.parentElement;
    if (!main) return false;
    const frame = main.getBoundingClientRect();
    const under = found.element.getBoundingClientRect();
    this.box.style.setProperty('top', `${String(under.bottom - frame.top + main.scrollTop + GAP)}px`);
    this.box.style.setProperty('left', `${String(Math.max(GAP, found.right - frame.left + main.scrollLeft - WIDTH))}px`);
    return true;
  }

  focusField(): void {
    this.foot.querySelector<HTMLElement>('textarea, input')?.focus({ preventScroll: true });
  }

  /** Asks `question` with what the conversation said so far; the page, not the session, holds it. */
  async ask(question: string): Promise<void> {
    const conversation: Said[] = this.exchanges.flatMap(({ question: asked, answer }) => (answer ? [{ by: 'you' as const, body: asked }, { by: 'ai' as const, body: answer.text }] : []));
    const exchange: Exchange = { question, rows: { question: this.row('you', markdown(question, 'comment-text')), answer: el('div', { className: 'ask-row ask-ai' }) } };
    this.exchanges.push(exchange);
    this.list.append(exchange.rows.question, exchange.rows.answer);
    this.update();
    this.list.scrollTop = this.list.scrollHeight;
    this.inView();
    const sent = await send('ask', { ...this.target(), text: question, conversation });
    if (!this.exchanges.includes(exchange)) return;
    if (sent && state.view.asking) exchange.id = state.view.asking.id;
    else exchange.failed = true;
    this.update();
  }

  /** Takes what the session answered, and draws each exchange as it now stands. */
  update(): void {
    const { asking: now } = state.view;
    for (const exchange of this.exchanges) {
      if (exchange.id === undefined || exchange.answer || exchange.failed) continue;
      if (now?.id !== exchange.id || now.failed) exchange.failed = true;
      else if (now.answer) exchange.answer = now.answer;
    }
    for (const exchange of this.exchanges) this.drawAnswer(exchange);
    this.drawFoot();
  }

  private row(by: 'you' | 'ai', ...content: (Node | string)[]): HTMLElement {
    return el('div', { className: `ask-row ask-${by}` }, avatar({ by }), el('div', { className: 'ask-main' }, ...content));
  }

  private answering(): boolean {
    return this.exchanges.some(one => !one.answer && !one.failed);
  }

  private drawAnswer(exchange: Exchange): void {
    const latest = exchange === this.exchanges.at(-1);
    // Only the latest answer's proposal can be added; one added stays with Undo while the conversation is open.
    const addable = latest && !!exchange.answer?.add && exchange.id === state.view.asking?.id && !state.view.submitted;
    const key = JSON.stringify([exchange.answer, exchange.failed, exchange.id !== undefined, exchange.added, addable]);
    if (exchange.drawn === key) return;
    exchange.drawn = key;
    const row = exchange.rows.answer;
    if (exchange.answer) {
      const proposal = exchange.answer.add !== undefined && (exchange.added || addable) ? [this.proposal(exchange, exchange.answer.add)] : [];
      row.replaceChildren(avatar({ by: 'ai' }), el('div', { className: 'ask-main' }, markdown(exchange.answer.text, 'comment-text'), ...proposal));
      if (row.dataset['answered'] !== 'true') {
        row.dataset['answered'] = 'true';
        animate(row, 'answer-in', FADE_IN, { ms: 'base', curve: 'linear' });
        this.showQuestion(exchange);
      }
      return;
    }
    if (exchange.failed) {
      const retry = el('button', { type: 'button', className: 'btn small' }, icon('retry'), 'Try again');
      retry.onclick = () => {
        this.forget(exchange);
        void this.ask(exchange.question);
      };
      row.replaceChildren(avatar({ by: 'ai' }), el('div', { className: 'ask-main ask-status' }, el('span', {}, 'The AI couldn’t answer.'), retry));
      return;
    }
    const cancel = el('button', { type: 'button', className: 'btn ghost small ask-cancel' }, 'Cancel');
    cancel.onclick = () => {
      void send('ask', { close: true });
      this.forget(exchange);
      this.drawFoot(exchange.question);
    };
    row.replaceChildren(
      avatar({ by: 'ai' }),
      el('div', { className: 'ask-main ask-status' }, el('span', { className: 'answering-text' }, attrs(icon('spinner'), { role: 'img', 'aria-label': 'AI is answering' }), 'Answering…'), cancel),
    );
  }

  /** A long answer starts at its question, so the conversation scrolls to read on. */
  private showQuestion(exchange: Exchange): void {
    this.list.scrollTop += exchange.rows.question.getBoundingClientRect().top - this.list.getBoundingClientRect().top - 4;
    this.inView();
  }

  /** Scrolls the pane, never past the popover's top, so all of it shows as it grows; at phone width the sheet stays put and its lines move up above it. */
  private inView(): void {
    const main = document.getElementById('main');
    const found = phone.matches ? this.anchor() : null;
    if (!main || (phone.matches && !found)) return;
    const frame = main.getBoundingClientRect();
    const box = this.box.getBoundingClientRect();
    const under = found ? (found.lines ?? found.element).getBoundingClientRect() : box;
    const bottom = phone.matches ? box.top - 8 : frame.bottom - 16;
    const by = Math.min(under.bottom - bottom, under.top - frame.top - 16);
    if (by > 0) scrollPane(main, main.scrollTop + by);
  }

  private forget(exchange: Exchange): void {
    this.exchanges.splice(this.exchanges.indexOf(exchange), 1);
    exchange.rows.question.remove();
    exchange.rows.answer.remove();
    this.drawFoot();
  }

  /** The item as it will stand on the fix list, with its one action, or once added the done line and Undo. */
  private proposal(exchange: Exchange, text: string): HTMLElement {
    const where = this.where();
    const head = el(
      'div',
      { className: 'comment-head' },
      avatar({ by: 'ai' }),
      el('strong', { className: 'comment-name' }, 'AI'),
      el('span', { className: 'pending-tag' }, words().pending),
      el('span', { className: 'spacer' }),
      el('span', { className: 'ask-card-lines' }, where.lines ? `${baseName(where.file)}:${linesLabel(where.lines)}` : baseName(where.file)),
    );
    const body = markdown(text, 'comment-text');
    (body.querySelector('p') ?? body).prepend(el('span', { className: 'ai-tag' }, '[AI]'), ' ');
    const { add, added } = words();
    let action: HTMLElement;
    if (exchange.added) {
      const undo = el('button', { type: 'button', className: 'undo' }, 'Undo');
      undo.onclick = async () => {
        const id = exchange.added;
        if (!id || !(await send('comment', { comment: id, delete: true }))) return;
        delete exchange.added;
        this.update();
        this.list.querySelector<HTMLElement>('.ask-add')?.focus();
      };
      action = el('div', { className: 'ask-done' }, icon('met'), attrs(el('span', {}, added), { role: 'status' }), undo);
    } else {
      const button = el('button', { type: 'button', className: 'btn primary small ask-add' }, add);
      button.onclick = async () => {
        button.disabled = true;
        if (!exchange.id || !(await send('ask', { add: exchange.id })) || !state.view.asking?.added) {
          button.disabled = false;
          return;
        }
        exchange.added = state.view.asking.added;
        if (!('thread' in this.asked)) this.startedThread ??= exchange.added;
        this.update();
        this.place();
        this.inView();
        const comment = document.querySelector(`.content [data-comment="${CSS.escape(exchange.added)}"]`);
        if (comment) flash([comment]);
        this.list.querySelector<HTMLElement>('.ask-done .undo')?.focus();
      };
      action = el('div', { className: 'ask-action' }, button);
    }
    return el('div', { className: 'ask-card' }, head, body, action);
  }

  private drawFoot(question?: string): void {
    const first = this.exchanges.length === 0;
    const busy = this.answering();
    const key = JSON.stringify([first, busy]);
    if (key === this.drawnFoot && question === undefined) return;
    this.drawnFoot = key;
    const had = this.foot.contains(document.activeElement);
    const kept = question ?? this.foot.querySelector<HTMLInputElement | HTMLTextAreaElement>('textarea, input')?.value ?? '';
    const field = first
      ? attrs(el('textarea', { className: 'composer-text', placeholder: 'Ask a question', value: kept, rows: 3 }), { 'aria-label': 'Question' })
      : attrs(el('input', { type: 'text', className: 'ask-field', placeholder: 'Ask a follow-up', value: kept, disabled: busy }), { 'aria-label': 'Follow-up question' });
    const button = el('button', { type: 'button', className: `btn small${first ? ' primary' : ''}`, disabled: busy }, 'Ask');
    const go = () => {
      const text = field.value.trim();
      if (!text || this.answering()) {
        field.focus();
        return;
      }
      field.value = '';
      void this.ask(text);
    };
    button.onclick = go;
    field.onkeydown = event => {
      if (event.key === 'Enter' && (!first || event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        go();
      }
    };
    this.foot.classList.toggle('first', first);
    this.foot.replaceChildren(field, button);
    const loose = document.activeElement === document.body || this.box.contains(document.activeElement);
    if (had || question !== undefined || (!busy && loose)) field.focus({ preventScroll: true });
  }

  /** Close, Esc or a click outside: nothing that was not added is kept. */
  close(refocus: boolean): void {
    if (open === this) open = null;
    void send('ask', { close: true });
    for (const pressed of document.querySelectorAll('.ask.pressed')) pressed.classList.remove('pressed');
    fadeAway(this.box);
    if (this.scrim.isConnected) fadeAway(this.scrim);
    if (refocus) this.opener()?.focus({ preventScroll: true });
    // After the redraw that may have called this one.
    if (!('thread' in this.asked)) queueMicrotask(asking.ended);
  }

  /** Where the keyboard goes back to: the thread's Ask AI, else the line or the file it was on. */
  private opener(): HTMLElement | null {
    const asked = this.target();
    if ('thread' in asked) return document.querySelector<HTMLElement>(`.content .thread[data-thread="${CSS.escape(asked.thread)}"] .thread-foot .ask`);
    const file = document.querySelector(`.content .file[data-file="${CSS.escape(asked.file)}"]`);
    return asked.lines ? (file?.querySelector<HTMLElement>(`tr[data-line="${String(asked.lines[1])}"] .line-num2`) ?? null) : (file?.querySelector<HTMLElement>('.file-comment') ?? null);
  }
}

document.addEventListener('pointerdown', event => {
  // The Ask AI that opened it closes it on its own click.
  const toggle = event.target instanceof Element && event.target.closest('.ask.pressed');
  if (open && event.target instanceof Node && !open.box.contains(event.target) && !toggle) open.close(false);
});
