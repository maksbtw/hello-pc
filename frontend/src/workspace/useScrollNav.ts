import { useEffect, useRef, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import type { PointNav } from './points';

/**
 * Scroll is the camera (README: Navigation). The wheel / trackpad, ↑ ↓ and PageUp/PageDown
 * fly to the current point's `nav.up` / `nav.down`.
 *
 * - One scroll = exactly one screen, however long or hard. Once a scroll starts a flight,
 *   the wheel is locked until the camera has landed; after that, the rest of the SAME
 *   scroll (a trackpad fling's inertia) is still ignored, so it never carries on to a
 *   second screen.
 * - A NEW scroll is accepted right after landing, without waiting for silence. It's told
 *   apart from inertia by what inertia never does: a pause between events (BURST_GAP,
 *   e.g. separate flicks of a mouse wheel), a change of direction, or a rise in strength
 *   (inertia only ever fades; a new flick of the fingers speeds up again).
 * - Long content scrolls natively first. Only a new scroll at its edge flies on, so one
 *   fling never both scrolls a list and jumps a screen.
 * - Ctrl+wheel (a trackpad pinch) is left alone: a point may use it (the 3D zoom).
 * - While the page itself is pinch-zoomed (the browser's magnifier), scrolling and the keys
 *   pan the magnified view: they never fly.
 */

const THRESHOLD = 40; // px of wheel delta before we commit to a flight
const BURST_GAP = 120; // ms without wheel events that separates two scrolls
const SETTLE_MS = 100; // after landing, wait this long before accepting a new scroll
const WINDOW = 5; // events per window when comparing strength (older vs newer)
const RISE = 1.3; // newer window this much stronger than the older = a new scroll
const MIN_RISE_PX = 10; // ...and at least this strong, so inertia jitter doesn't count

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Can `from` (or a scrollable ancestor up to `root`) still scroll in direction `dy`? */
function canScrollNatively(from: EventTarget | null, root: HTMLElement, dy: number): boolean {
  let el = from instanceof Element ? from : null;
  while (el && el !== root) {
    if (el instanceof HTMLElement && el.scrollHeight > el.clientHeight + 1) {
      const { overflowY } = getComputedStyle(el);
      if (overflowY === 'auto' || overflowY === 'scroll') {
        if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
        if (dy < 0 && el.scrollTop > 0) return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

// the browser's pinch zoom is on: the visual viewport is magnified over the page
const pinched = () => (window.visualViewport?.scale ?? 1) > 1.01;

const isTyping = (t: EventTarget | null) =>
  t instanceof Element && !!t.closest('input, textarea, select, [contenteditable]');

/** `nav` must be null while the camera is moving (or on an unknown URL). */
export function useScrollNav(rootRef: RefObject<HTMLElement>, nav: PointNav | null) {
  // Both read through refs: the listeners (and the scroll state inside them) must live for
  // the whole session. useNavigate() returns a new function on every URL change, so
  // depending on it would re-bind the listeners mid-scroll and reset the lock.
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const navRef = useRef(nav);
  navRef.current = nav;

  // Earliest time a new scroll may fly: a moment after each landing.
  const readyAt = useRef(0);
  const standing = nav !== null;
  useEffect(() => {
    if (standing) readyAt.current = performance.now() + SETTLE_MS;
  }, [standing]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const ready = () => navRef.current !== null && performance.now() >= readyAt.current;

    const go = (dir: 1 | -1) => {
      const n = navRef.current;
      const to = n && (dir > 0 ? n.down : n.up);
      if (to) navigateRef.current(to);
    };

    let acc = 0;
    let lastTs = -Infinity;
    let lastSign = 0;
    let strength: number[] = []; // |delta| of the latest events of the current scroll
    let locked = false; // this scroll flew: ignore it until a new scroll after landing
    let spent = false; // this scroll flew or scrolled content natively

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented || pinched()) return;
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      if (Math.abs(dy) <= Math.abs(e.deltaX)) return; // sideways gesture: not ours

      // Event time, not handling time: if the main thread is busy (a heavy point mounting
      // after landing), queued inertia events keep their real spacing and don't fake a pause.
      const sign = Math.sign(dy);
      const paused = e.timeStamp - lastTs > BURST_GAP;
      const reversed = sign !== lastSign;
      lastTs = e.timeStamp;
      lastSign = sign;

      if (paused || reversed) strength = [];
      strength.push(Math.abs(dy));
      if (strength.length > 2 * WINDOW) strength.shift();
      const rising =
        strength.length === 2 * WINDOW &&
        avg(strength.slice(WINDOW)) > avg(strength.slice(0, WINDOW)) * RISE &&
        avg(strength.slice(WINDOW)) >= MIN_RISE_PX;

      // A new scroll starts. While still flying, nothing counts: the lock holds.
      if ((paused || reversed || (spent && rising)) && (!locked || ready())) {
        locked = false;
        spent = false;
        acc = 0;
      }

      if (locked) {
        e.preventDefault(); // the old scroll must not scroll the new screen either
        return;
      }
      if (canScrollNatively(e.target, root, dy)) {
        spent = true;
        return;
      }
      e.preventDefault();
      if (spent || !ready()) return;

      acc += dy;
      if (Math.abs(acc) < THRESHOLD) return;
      acc = 0;
      locked = true;
      spent = true;
      go(dy > 0 ? 1 : -1);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || isTyping(e.target) || pinched()) return;
      const dir = e.key === 'ArrowDown' || e.key === 'PageDown' ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' ? -1 : 0;
      if (!dir) return;
      if (canScrollNatively(document.activeElement, root, dir)) return;
      e.preventDefault();
      if (ready()) go(dir);
    };

    root.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    return () => {
      root.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
    };
  }, [rootRef]);
}
