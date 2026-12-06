import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useEnterToFly } from '../workspace/FlyLink';

/**
 * A button written on the drawing sheet by hand, in white chalk-pencil (on a cyanotype, marks
 * bleach the blue out): a label boxed the way a draftsman boxes a note, lines run past the
 * corners, with a red pencil arrow. Hover or focus and the box is shaded in and the arrow
 * nudges on; press (or Enter) and the pencil bears down, then we fly.
 *
 * The wobble and grain come from the sheet's chalk filter (ChalkFilter), so the font's clean
 * outlines read as pencil.
 */

function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// the box's viewBox: about the button's own proportions, so the strokes keep their shape
const BOX_W = 600, BOX_H = 100;

/** A draftsman's box: each side a slightly bowed line run past the corners, drawn twice. */
function sketchBox() {
  const rnd = mulberry32(7);
  const j = (k: number) => (rnd() - 0.5) * k;
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    const mx = (x1 + x2) / 2 + j(3), my = (y1 + y2) / 2 + j(3);
    return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  };
  const pass = (o: number) => {
    const ox = () => 6 + rnd() * 10, oy = () => 5 + rnd() * 7; // overshoot past the corners
    const t = o + j(3), b = BOX_H - o + j(3), l = o + j(4), r = BOX_W - o + j(4);
    return [
      line(l - ox(), t, r + ox(), t + j(2)),
      line(r, t - oy(), r + j(2), b + oy()),
      line(r + ox(), b, l - ox(), b + j(2)),
      line(l, b + oy(), l + j(2), t - oy()),
    ].join(' ');
  };
  return { first: pass(0), second: pass(2.5) };
}
const BOX = sketchBox();
// the shading inside the box, a touch inside its lines
const SHADE = `M3,4 L${BOX_W - 2},2.5 L${BOX_W - 3.5},${BOX_H - 3} L2.5,${BOX_H - 2} Z`;
// a pencil arrow pointing down, the way scrolling goes
const ARROW = 'M10,2.5 C9.3,10 10.7,18 10,27.5 M3.5,19.5 C6.6,22.6 8.6,25.2 10,27.8 C11.6,25.2 13.6,22.4 16.5,19';

export default function PaperLink({ to, label, className = '' }: { to: string; label: string; className?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const pressed = useEnterToFly(ref, to);

  return (
    <Link ref={ref} to={to} className={`paper-link ${className}`} data-pressed={pressed ? '' : undefined} aria-keyshortcuts="Enter">
      <svg className="pl-box" viewBox={`0 0 ${BOX_W} ${BOX_H}`} preserveAspectRatio="none" aria-hidden>
        <path className="pl-shade" d={SHADE} />
        <path d={BOX.first} vectorEffect="non-scaling-stroke" />
        <path className="pl-second" d={BOX.second} vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="pl-word">{label}</span>
      <svg className="pl-arrow" viewBox="0 0 20 30" aria-hidden>
        <path d={ARROW} vectorEffect="non-scaling-stroke" />
      </svg>
    </Link>
  );
}
