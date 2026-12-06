import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/**
 * A clipboard sheet turning over the clip, the way paper does: it bends. Closing, its bottom
 * lifts first and the curl rolls up to the clip until the sheet stands on edge there, out of
 * sight; opening runs it backward, the sheet unrolling down onto the stack. The bent part is
 * cut into strips across, each hinged to the one above and turned a little more, each with
 * its slice of the rendered paper and the print, shaded as it turns from the light. Where the
 * sheet already lies flat, the real sheet it sits in shows instead (cut at `--cut` from the
 * bottom), so landing swaps nothing. Under the lifted part, a soft shadow on the sheet below.
 */

const N = 30; // strips: enough that the bend reads as a curve
const BEND = 0.2; // half the bend's length, as parts of the sheet
const LIFT = Math.PI / 2; // upright: it ends edge-on at the clip, out of sight
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// where the bend is at progress t: below the sheet at 0 (flat), above the clip at 1 (gone)
const bendAt = (t: number) => 1 + BEND - t * (1 + 2 * BEND);
// how far the sheet at s (0 at the clip, 1 at the bottom) is turned up
const turn = (t: number, s: number) => {
  const c = bendAt(t);
  return LIFT * smooth(c - BEND, c + BEND, s);
};
const easeOut = (p: number) => 1 - (1 - p) * (1 - p);
const easeInOut = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
// turning up toward you, the face turns from the key light (top left) and darkens
const shade = (a: number) => Math.min(0.5, (0.6 - (0.6 * Math.cos(a) - 0.42 * Math.sin(a))) * 0.48);

export default function PageCurl({
  dir,
  sheet,
  content,
  onDone,
}: {
  dir: 'in' | 'out';
  /** the rendered paper (with a bleed round the sheet, as parts of it) */
  sheet: { url: string; bx: number; by: number };
  content: () => ReactNode;
  onDone: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const strips = useRef<HTMLDivElement[]>([]);
  const faces = useRef<HTMLDivElement[]>([]);
  const prints = useRef<HTMLDivElement[]>([]);
  const shades = useRef<HTMLDivElement[]>([]);
  const shadow = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    root.current!.setAttribute('inert', ''); // the print in it is a picture: nothing to reach
    const paper = root.current!.parentElement!;
    setSize({ w: paper.offsetWidth, h: paper.offsetHeight });
  }, []);

  const done = useRef(onDone);
  done.current = onDone;
  // laid out before the first paint, so no frame shows the strips flat or the sheet uncut
  useLayoutEffect(() => {
    if (!size) return;
    const sheetStyle = root.current!.parentElement!.style;
    const h = size.h / N;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ms = dir === 'in' ? 720 : 560;
    const t0 = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const p = reduce ? 1 : Math.min(1, (now - t0) / ms);
      const t = dir === 'in' ? 1 - easeOut(p) : easeInOut(p);
      const gone = smooth(0.8, 1, t);
      // the strips still lying flat, from the clip down: the real sheet shows there
      let flat = 0;
      while (flat < N && turn(t, (flat + 1) / N) < 1e-3) flat++;
      sheetStyle.setProperty('--cut', `${size.h - flat * h}px`);
      let prev = 0;
      for (let i = 0; i < N; i++) {
        const a = turn(t, (i + 0.5) / N);
        strips.current[i].style.transform = `rotateX(${a - prev}rad)`;
        prev = a;
        // shaded along the strip, so the bend darkens smoothly, not in bands
        const top = shade(turn(t, i / N));
        const end = shade(turn(t, (i + 1) / N));
        shades.current[i].style.background = `linear-gradient(rgb(28 22 16 / ${top}), rgb(28 22 16 / ${end}))`;
        // all stood up at the clip, it's a grey bar there: it fades as it gets there
        faces.current[i].style.opacity = gone > 0 ? String(1 - gone) : '';
        faces.current[i].style.visibility = i < flat ? 'hidden' : '';
        // squashed by the turn the print would be noise: it fades as the sheet lifts, and
        // inks back in as it lies down, matching the real sheet where they meet
        prints.current[i].style.opacity = String(1 - 0.92 * smooth(0.04, 0.75, a));
      }
      const s = shadow.current!.style;
      s.top = `${Math.max(0, bendAt(t) - BEND) * 100}%`;
      s.opacity = String(Math.sin(Math.PI * Math.min(1, t * 1.15)));
      if (p < 1) raf = requestAnimationFrame(frame);
      else done.current();
    };
    frame(t0);
    return () => cancelAnimationFrame(raf);
  }, [size, dir]);

  const strip = (i: number): ReactNode => {
    if (!size || i === N) return null;
    const h = size.h / N;
    return (
      <div
        ref={(el) => {
          if (el) strips.current[i] = el;
        }}
        className="cb-strip"
        // a hair taller than its share, so no seam opens at the hinges
        style={{ top: i === 0 ? 0 : h, height: h + 0.6 }}
      >
        <div
          ref={(el) => {
            if (el) faces.current[i] = el;
          }}
          className="cb-strip-face"
          style={{
            backgroundImage: `url('${sheet.url}')`,
            backgroundSize: `${size.w * (1 + 2 * sheet.bx)}px ${size.h * (1 + 2 * sheet.by)}px`,
            backgroundPosition: `${-size.w * sheet.bx}px ${-(size.h * sheet.by + i * h)}px`,
          }}
        >
          <div
            ref={(el) => {
              if (el) prints.current[i] = el;
            }}
            className="cb-face cb-ghost"
            style={{ top: -i * h, width: size.w, height: size.h }}
          >
            {content()}
          </div>
          <div
            ref={(el) => {
              if (el) shades.current[i] = el;
            }}
            className="cb-strip-shade"
          />
        </div>
        {strip(i + 1)}
      </div>
    );
  };

  return (
    <div ref={root} className="cb-curl" aria-hidden>
      <div ref={shadow} className="cb-curl-shadow" />
      {strip(0)}
    </div>
  );
}
