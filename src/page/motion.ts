// The design's motion (docs/design/DESIGN.md, Motion), played with the Web Animations API, which the strict CSP allows.
// Under reduced motion each keeps opacity and colour only: things fade, then snap.
import { attrs } from './dom';

type Timing = { ms: 'fast' | 'base' | 'slow' | number; curve: 'ease-out' | 'ease-in' | 'linear'; delay?: number; fill?: FillMode };

const root = getComputedStyle(document.documentElement);
const token = (name: string) => root.getPropertyValue(`--${name}`).trim();

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What reduced motion keeps of an element arriving. */
export const FADE_IN: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

export const duration = (ms: Timing['ms']) => (typeof ms === 'number' ? ms : Number.parseFloat(token(ms)));

export const animate = (element: Element, id: string, frames: Keyframe[], { ms, curve, delay = 0, fill = 'backwards' }: Timing) =>
  element.animate(frames, { id, duration: duration(ms), delay, fill, easing: curve === 'linear' ? 'linear' : token(curve) });

/** Stops the motion this module plays on an element, so it shows as it is. */
export function settle(element: Element): void {
  for (const running of element.getAnimations()) if (running.id) running.cancel();
}

/** Fades an element out and then runs `done`, unless something stopped the fade first; a fade already going on goes on. */
export function fadeOut(element: Element, ms: Timing['ms'], done: () => void, curve: Timing['curve'] = 'linear'): void {
  if (element.getAnimations().some(running => running.id === 'fade-out')) return;
  const fade = animate(element, 'fade-out', [{ opacity: 1 }, { opacity: 0 }], { ms, curve, fill: 'forwards' });
  fade.finished.then(
    () => {
      done();
      fade.cancel();
    },
    () => {},
  );
}

/** A count that changed rises into place. */
export const tick = (element: Element) =>
  animate(element, 'tick', reduced() ? [{ opacity: 0.55 }, { opacity: 1 }] : [{ opacity: 0.55, transform: 'translateY(2px)' }, { opacity: 1, transform: 'none' }], {
    ms: 'base',
    curve: reduced() ? 'linear' : 'ease-out',
  });

/** Opens an element from nothing to its height, its content fading in after it starts. */
export function grow(element: HTMLElement): void {
  settle(element);
  if (reduced()) {
    animate(element, 'grow', FADE_IN, { ms: 'base', curve: 'linear' });
    return;
  }
  const { paddingTop, paddingBottom } = getComputedStyle(element);
  element.classList.add('growing');
  const opening = animate(element, 'grow', [{ height: '0px', paddingTop: '0px', paddingBottom: '0px' }, { height: `${String(element.offsetHeight)}px`, paddingTop, paddingBottom }], {
    ms: 'slow',
    curve: 'ease-out',
  });
  animate(element, 'grow-fade', FADE_IN, { ms: 'base', curve: 'linear', delay: 80 });
  const done = () => {
    element.classList.remove('growing');
  };
  opening.finished.then(done, done);
}

/** Fades an element, then closes its height, then runs `done`. */
export function shrink(element: HTMLElement, done: () => void): void {
  const fade = duration('fast');
  if (reduced()) {
    fadeOut(element, 'base', done);
    return;
  }
  const { paddingTop, paddingBottom } = getComputedStyle(element);
  element.classList.add('growing');
  animate(element, 'shrink-fade', [{ opacity: 1 }, { opacity: 0 }], { ms: 'fast', curve: 'linear', fill: 'forwards' });
  const closing = animate(element, 'shrink', [{ height: `${String(element.offsetHeight)}px`, paddingTop, paddingBottom }, { height: '0px', paddingTop: '0px', paddingBottom: '0px' }], {
    ms: 'slow',
    curve: 'ease-out',
    delay: fade,
    fill: 'forwards',
  });
  closing.finished.then(done, () => {
    element.classList.remove('growing');
  });
}

/** Fades an element out and keeps it hidden, for something about to take its place; cancel the animation to show it again. */
export const fadeAside = (element: Element) => animate(element, 'fade-aside', [{ opacity: 1 }, { opacity: 0 }], { ms: 'fast', curve: 'ease-in', fill: 'forwards' });

/** Puts `next` in the place of `old`: it fades in while the height follows by fold, or only fades under reduced motion. */
export function swapIn(old: HTMLElement, next: HTMLElement): void {
  const from = old.offsetHeight;
  old.replaceWith(next);
  animate(next, 'swap-in', FADE_IN, { ms: 'base', curve: 'linear' });
  const to = next.offsetHeight;
  if (reduced() || !from || from === to) return;
  next.classList.add('growing');
  const fold = animate(next, 'swap-fold', [{ height: `${String(from)}px` }, { height: `${String(to)}px` }], { ms: to > from ? 'slow' : 'base', curve: 'ease-out' });
  const done = () => {
    next.classList.remove('growing');
  };
  fold.finished.then(done, done);
}

/**
 * Scroll and mark's scroll: `scroller` eases to `top` in 320ms, after a cut to one screen away when it is farther;
 * at once under reduced motion. It stops where it is when the person scrolls meanwhile.
 */
export function scrollPane(scroller: HTMLElement, top: number): void {
  for (const running of scroller.getAnimations()) if (running.id === 'scroll') running.cancel();
  // Not held to the scroll height now: something opening on the way may still be making room for the target.
  const to = Math.max(0, top);
  if (reduced()) {
    scroller.scrollTop = to;
    return;
  }
  const screen = scroller.clientHeight;
  scroller.scrollTop = Math.max(to - screen, Math.min(to + screen, scroller.scrollTop));
  const from = scroller.scrollTop;
  // An animation with no keyframes keeps the time and the house curve; each frame scrolls by its progress.
  const timing = animate(scroller, 'scroll', [], { ms: 'slow', curve: 'ease-out', fill: 'none' });
  let last = from;
  const step = () => {
    if (timing.playState === 'idle') return;
    if (Math.abs(scroller.scrollTop - last) > 1) {
      timing.cancel();
      return;
    }
    const progress = timing.playState === 'finished' ? 1 : (timing.effect?.getComputedTiming().progress ?? 0);
    scroller.scrollTop = from + (to - from) * progress;
    last = scroller.scrollTop;
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Scroll and mark's mark: the elements flash in the line-pick tone and fade over 1.4s, from the start again on a second call; one mark at a time. */
export function flash(elements: Element[]): void {
  for (const marked of document.querySelectorAll('.flash')) if (!elements.includes(marked)) marked.classList.remove('flash');
  for (const element of elements) {
    for (const running of element.getAnimations({ subtree: true })) if (running instanceof CSSAnimation && running.animationName === 'flash') running.cancel();
    element.classList.remove('flash');
    element.getBoundingClientRect();
    element.classList.add('flash');
  }
}

/** A menu or a pane that goes fades out, out of reach of the keyboard and screen readers, then leaves the page. */
export function fadeAway(element: HTMLElement): void {
  attrs(element, { inert: '', 'aria-hidden': 'true' });
  fadeOut(element, 'fast', () => {
    element.remove();
  });
}
