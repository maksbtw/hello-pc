import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useEnterToFly } from '../workspace/FlyLink';

/**
 * A link written on the drawing sheet by hand, in white chalk-pencil (on a cyanotype, marks
 * bleach the blue out). Hover or keyboard focus and a pencil loops it, and the loop runs back
 * the way it came on leave; press (or Enter) and the pencil bears down, then we fly.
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

/** A hand-drawn loop round (50, 50) in a 100×100 box: wanders a little, overshoots its start. */
function penLoop() {
  const rnd = mulberry32(42);
  const start = -2.6, sweep = Math.PI * 2 + 0.55;
  const n = 26;
  const ph = rnd() * 6;
  const p: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = start + sweep * t;
    // drifts outward as it goes round, so the overshoot doesn't land on the start
    const k = 1 + 0.035 * Math.sin(a * 2 + ph) + 0.07 * t + (rnd() - 0.5) * 0.012;
    p.push([50 + Math.cos(a) * 46 * k, 50 + Math.sin(a) * 46 * k]);
  }
  // Catmull-Rom through the points, as cubic Béziers
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
export const LOOP = penLoop();

export default function PaperLink({ to, label, className = '' }: { to: string; label: string; className?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const pressed = useEnterToFly(ref, to);

  return (
    <Link ref={ref} to={to} className={`paper-link ${className}`} data-pressed={pressed ? '' : undefined} aria-keyshortcuts="Enter">
      <span className="pl-word">{label}</span>
      <svg className="pl-loop" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <path d={LOOP} pathLength={1} vectorEffect="non-scaling-stroke" />
      </svg>
    </Link>
  );
}
