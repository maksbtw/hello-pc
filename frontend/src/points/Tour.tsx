import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SkLine } from '../workspace/Skeleton';
import { APP_PATH, MAIN_JOURNEY_PATH } from '../workspace/partPoints';
import meta from './about-slate.json';
import { BoardChalkFilter } from './ChalkFilter';
import PaperLink from './PaperLink';
import { ConceptsDrawing, ExploreDrawing, JourneysDrawing } from './TourDrawings';
import './tour.css';

/**
 * Landing window 2 [0, -1]: what's inside, chalked on a school slate lying on the mat under
 * the hero's sheet (the still is baked by tools/slate). Explore and Journeys are links; then
 * down to the PC.
 */

const IMG = '/hero/slate.webp';
const BOX = { x0: 0.145, x1: 0.855, y0: 0.07, y1: 0.95 }; // where the board may sit: centred, clear of the map pill

type Box = { left: number; top: number; width: number; height: number };

function layout(w: number, h: number) {
  const bw = (BOX.x1 - BOX.x0) * w,
    bh = (BOX.y1 - BOX.y0) * h;
  const { board, aspect, content: c } = meta;
  const iw = Math.min(bw / board.w, (bh * aspect) / board.h),
    ih = iw / aspect;
  const cx = ((BOX.x0 + BOX.x1) / 2) * w,
    cy = ((BOX.y0 + BOX.y1) / 2) * h;
  const left = cx - (board.x + board.w / 2) * iw,
    top = cy - (board.y + board.h / 2) * ih;
  return {
    img: { left, top, width: iw, height: ih } as Box,
    content: {
      left: left + c.x * iw,
      top: top + c.y * ih,
      width: c.w * iw,
      height: c.h * ih,
    } as Box,
  };
}

/** The slate, fitted into the window like the hero's sheet; `children` are chalked on it. */
function Slate({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setSize({ w: el.clientWidth, h: el.clientHeight });
    const ro = new ResizeObserver(([e]) =>
      setSize({ w: e.contentRect.width, h: e.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const lay = size ? layout(size.w, size.h) : null;
  return (
    <div ref={ref} className="slate">
      {lay && (
        <>
          <img className="sl-img" src={IMG} alt="" draggable={false} style={lay.img} />
          <div
            className="sl-content"
            style={{ ...lay.content, transform: `rotate(${-meta.tilt}deg)` }}
          >
            {children}
          </div>
        </>
      )}
    </div>
  );
}

// a chalk loop round a drawing (its box is about 1.3:1): wanders a little, overshoots its start
const LOOP = (() => {
  const p: [number, number][] = [];
  const n = 24,
    start = -2.5,
    sweep = Math.PI * 2 + 0.5;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      a = start + sweep * t;
    const k = 1 + 0.04 * Math.sin(a * 2 + 1.3) + 0.07 * t;
    p.push([65 + Math.cos(a) * 60 * k, 50 + Math.sin(a) * 46 * k]);
  }
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)],
      p1 = p[i],
      p2 = p[i + 1],
      p3 = p[Math.min(p.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
})();

function Section({
  to,
  name,
  text,
  soon,
  children,
}: {
  to?: string;
  name: string;
  text: string;
  soon?: boolean;
  children: ReactNode;
}) {
  const body = (
    <>
      <span className="sl-picbox">
        {children}
        {to && (
          <svg className="sl-loop" viewBox="0 0 130 100" aria-hidden>
            <path d={LOOP} pathLength={1} />
            <path d={LOOP} pathLength={1} transform="rotate(-4 65 50) translate(2 -1.5)" />
          </svg>
        )}
      </span>
      <span className="sl-name">
        {name}
        {soon && <span className="sl-soon">soon</span>}
      </span>
      <span className="sl-text">{text}</span>
    </>
  );
  return (
    <li className="sl-section">
      {to ? (
        <Link to={to} className="sl-link">
          {body}
        </Link>
      ) : (
        <div className="sl-link" data-soon="">
          {body}
        </div>
      )}
    </li>
  );
}

export function Tour() {
  return (
    <div className="relative h-full">
      <BoardChalkFilter />
      <Slate>
        <h2 className="sl-title">
          What’s inside
          <svg className="sl-underline" viewBox="0 0 300 16" preserveAspectRatio="none" aria-hidden>
            <path d="M3,10 C60,6 130,9 190,7 C235,5.5 270,6 297,9" />
          </svg>
        </h2>
        <ul className="sl-sections">
          <Section
            to={APP_PATH}
            name="Explore"
            text="Take apart a 3D computer. Click a part to see what it does."
          >
            <ExploreDrawing />
          </Section>
          <Section
            to={MAIN_JOURNEY_PATH}
            name="Journeys"
            text="Type something and follow it from the key to the screen."
          >
            <JourneysDrawing />
          </Section>
          <Section name="Concepts" text="Bits, bytes, cache and more, in plain words." soon>
            <ConceptsDrawing />
          </Section>
        </ul>
        <PaperLink to={APP_PATH} label="Open the computer" />
      </Slate>
    </div>
  );
}

export function TourSkeleton() {
  return (
    <div className="flex h-full items-center justify-center px-8">
      <div className="w-full max-w-3xl">
        <SkLine className="h-10 w-80" />
        <div className="mt-10">
          {[0, 1, 2].map((i) => (
            <div key={i} className="grid grid-cols-[14rem_1fr] gap-8 py-7">
              <SkLine className="w-32" />
              <div className="flex flex-col gap-2.5">
                <SkLine className="w-11/12" />
                <SkLine className="w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
