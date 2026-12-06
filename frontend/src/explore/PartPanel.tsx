import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { create } from 'zustand';
import { useAppStore } from '../store/useAppStore';
import { parts } from '../data/parts';
import type { PartName } from '../data/parts';
import type { Level } from '../types/api';
import { ASSEMBLY_PARTS } from '../three/catalog';
import { useListHover } from './listHover';
import { useFlyArrow } from '../workspace/FlyLink';
import { MAIN_JOURNEY_PATH, PART_POINT } from '../workspace/partPoints';
import meta from '../points/explore-clipboard.json';
import PageCurl from './PageCurl';
import './clipboard.css';

/**
 * Explore panel: a clipboard lying on the mat beside the PC (baked by tools/clipboard), with
 * the live sheets between its board and its clip: each one the bake's rendered sheet, printed.
 * The parts list is the sheet underneath; opening a part unrolls its own sheet down from the
 * clip over it, closing rolls it back up (PageCurl).
 * Printed in the blueprints' blue, filled in black; the visitor's marks are red pencil.
 */

const LEVELS: { id: Level; label: string }[] = [
  { id: 'noob', label: 'Basics' },
  { id: 'expert', label: 'Expert' },
];

// parts opened this visit: their box on the list gets a pencil tick
const useVisited = create<{ seen: Set<PartName>; add: (p: PartName) => void }>((set) => ({
  seen: new Set(),
  add: (p) => set((s) => (s.seen.has(p) ? s : { seen: new Set(s.seen).add(p) })),
}));

/** A red pencil stroke: the paper's tooth breaks it up (#cb-pencil). */
function Pencil({ d, className, viewBox }: { d: string; className: string; viewBox: string }) {
  return (
    <svg className={`cb-pencil ${className}`} viewBox={viewBox} preserveAspectRatio="none" aria-hidden>
      <path d={d} pathLength={1} />
    </svg>
  );
}
const TICK = 'M3,12 C5,13.5 6.6,15.6 8,18.5 C10.5,11 13.8,6.2 19,1.5';
const RING =
  'M8,22 C4,12 30,3 62,4 C88,5 99,12 97,21 C95,31 70,36 46,35 C20,34 4,29 6,19 C7,14 14,9 22,7';

function PencilFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <filter id="cb-pencil" x="-10%" y="-30%" width="120%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="4" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="1.4" xChannelSelector="R" yChannelSelector="G" result="ink" />
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="8" result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.75" result="tooth" />
        <feComposite in="ink" in2="tooth" operator="in" />
      </filter>
    </svg>
  );
}

/** A printed button on the sheet: a solid block of the form's blue, the fly arrow on it. */
function SheetLink({ to, children }: { to: string; children: ReactNode }) {
  const Arrow = useFlyArrow(to);
  return (
    <Link to={to} className="cb-go">
      <span>{children}</span>
      {Arrow && <Arrow className="cb-go-arrow" strokeWidth={2} aria-hidden />}
    </Link>
  );
}

/** The sheet underneath: every part you can click on the model, also the keyboard way in. */
function ListSheet() {
  const setSelectedPart = useAppStore((s) => s.setSelectedPart);
  const setHovered = useListHover((s) => s.set);
  const seen = useVisited((s) => s.seen);
  return (
    <>
      <h2 className="cb-title">Pick a part</h2>
      <p className="cb-note">
        Click a part on the computer or pick it from the list. Drag to turn the computer on the
        table; pinch or use + / − to zoom.
      </p>
      <ul className="cb-list" aria-label="Computer parts">
        {ASSEMBLY_PARTS.map((part) => (
          <li key={part}>
            <button
              type="button"
              data-part-button={part}
              onClick={() => setSelectedPart(part)}
              onPointerEnter={() => setHovered(part)}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(part)}
              onBlur={() => setHovered(null)}
              className="cb-row"
            >
              <span className="cb-box" aria-hidden>
                {seen.has(part) && <Pencil className="cb-tick" viewBox="0 0 20 20" d={TICK} />}
              </span>
              <span className="cb-row-name">{parts[part].title}</span>
              {seen.has(part) && <span className="sr-only">(opened)</span>}
              <ChevronRight className="cb-row-arrow" strokeWidth={2} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {/* The /app "down" button is inactive on purpose: the main journey is entered here. */}
      <div className="cb-foot">
        <SheetLink to={MAIN_JOURNEY_PATH}>Follow your text through the computer</SheetLink>
      </div>
    </>
  );
}

/** A part's sheet. `ghost`: only its picture, printed on the bent part (PageCurl). `landed`: down on the stack, yours to use. */
function PartSheet({
  part,
  onClose,
  ghost,
  landed,
}: {
  part: PartName;
  onClose: () => void;
  ghost?: boolean;
  landed?: boolean;
}) {
  const level = useAppStore((s) => s.level);
  const setLevel = useAppStore((s) => s.setLevel);
  const add = useVisited((s) => s.add);
  useEffect(() => {
    if (!ghost) add(part);
  }, [add, part, ghost]);

  // Opening a part moves focus to its title, so keyboard and screen-reader users land in
  // the new content.
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (landed) titleRef.current?.focus({ preventScroll: true });
  }, [landed]);
  // the ring is drawn when you pick a level, not every time the sheet appears
  const shown = useRef(false);
  useEffect(() => {
    shown.current = true;
  }, []);

  return (
    <>
      <div className="cb-head">
        <h2 ref={titleRef} tabIndex={-1} className="cb-title">
          {parts[part].title}
        </h2>
        <button type="button" onClick={onClose} className="cb-back">
          <ChevronLeft className="cb-back-icon" strokeWidth={2.2} aria-hidden />
          All parts
        </button>
      </div>
      <p className="cb-tagline">{parts[part].tagline}</p>

      <div className="cb-field" role="group" aria-label="Reading level">
        <span className="cb-label" aria-hidden>
          Read as
        </span>
        {LEVELS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={level === l.id}
            onClick={() => setLevel(l.id)}
            className="cb-level"
          >
            {l.label}
            {level === l.id && (
              <Pencil className={shown.current ? 'cb-ring cb-drawn' : 'cb-ring'} viewBox="0 0 100 40" d={RING} />
            )}
          </button>
        ))}
      </div>

      <p className="cb-text">{parts[part].description[level]}</p>

      <h3 className="cb-label cb-label-head">In short</h3>
      <ul className="cb-facts">
        {parts[part].facts.map((fact, i) => (
          <li key={i}>{fact}</li>
        ))}
      </ul>
      <div className="cb-lines" aria-hidden />

      {/* Way out: the part's own point (README: Entering a part from the 3D model). Parts
          without a point of their own have no way out here. */}
      {PART_POINT[part] && (
        <div className="cb-foot">
          <p className="cb-note">See its types up close, in 3D.</p>
          <SheetLink to={PART_POINT[part]}>Go to component</SheetLink>
        </div>
      )}
    </>
  );
}

/** One sheet on the board: the rendered sheet, the print on it; while it turns, cut where it bends (`curl`). React 18 doesn't know `inert` yet, so the attribute is set directly. */
function SheetDiv({ inert, curl, children }: { inert: boolean; curl?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // before the sheet's own effects, so a landed sheet can take focus
  useLayoutEffect(() => {
    ref.current?.toggleAttribute('inert', inert);
  }, [inert]);
  return (
    <div ref={ref} className="cb-sheet" data-curl={curl ? '' : undefined}>
      {/* the sheet itself, rendered: its paper, cockle, rolled corner and shadow */}
      <div className="cb-render" aria-hidden />
      <div className="cb-face">{children}</div>
      {curl}
    </div>
  );
}

// a part's sheet: unrolling onto the stack, lying there, or rolling away
type Sheet = { part: PartName; key: number; phase: 'in' | 'still' | 'out' };
const PAPER = { url: '/hero/clipboard-paper.webp', bx: meta.bleed.x, by: meta.bleed.y };

export default function PartPanel() {
  const selectedPart = useAppStore((s) => s.selectedPart);
  const setSelectedPart = useAppStore((s) => s.setSelectedPart);

  // the part sheets on the board, bottom to top: the top one is the open part; one under it
  // stays until the new one has landed, one rolling away stays until it's gone
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const n = useRef(0);
  useEffect(() => {
    setSheets((s) => {
      const top = s.filter((x) => x.phase !== 'out').pop();
      if (top?.part === selectedPart) return s;
      if (!selectedPart) return s.map((x) => ({ ...x, phase: 'out' as const }));
      return [...s.filter((x) => x.phase !== 'out'), { part: selectedPart, key: ++n.current, phase: 'in' as const }];
    });
  }, [selectedPart]);
  // landed: the sheets under it are covered for good
  const landed = (key: number) =>
    setSheets((all) =>
      all
        .filter((x) => x.phase === 'out' || x.key >= key)
        .map((x) => (x.key === key && x.phase === 'in' ? { ...x, phase: 'still' as const } : x)),
    );
  const gone = (key: number) => setSheets((all) => all.filter((x) => x.key !== key));

  // closing puts focus back on that part in the list, once the list is live again
  const refocus = useRef<PartName | null>(null);
  const close = (part: PartName) => {
    refocus.current = part;
    setSelectedPart(null);
  };

  const top = sheets.filter((s) => s.phase !== 'out').pop();
  useEffect(() => {
    if (top || !refocus.current) return;
    document.querySelector<HTMLElement>(`[data-part-button="${refocus.current}"]`)?.focus();
    refocus.current = null;
  }, [top]);
  const vars = {
    '--cb-aspect': meta.aspect,
    '--cb-right': 1 - meta.board.x - meta.board.w,
    '--px': meta.paper.x,
    '--py': meta.paper.y,
    '--pw': meta.paper.w,
    '--ph': meta.paper.h,
    '--blx': meta.bleed.x,
    '--bly': meta.bleed.y,
  } as CSSProperties;

  return (
    <aside className="cb" style={vars} aria-label="Parts of the computer">
      <PencilFilter />
      <img className="cb-img" src="/hero/clipboard.webp" alt="" draggable={false} />
      <div className="cb-paper">
        <SheetDiv inert={!!top}>
          <ListSheet />
        </SheetDiv>
        {/* one sheet from unrolling to gone, so landing swaps nothing */}
        {sheets.map((s) => (
          <SheetDiv
            key={s.key}
            inert={s !== top || s.phase !== 'still'}
            curl={
              s.phase !== 'still' && (
                <PageCurl
                  key={s.phase}
                  dir={s.phase}
                  sheet={PAPER}
                  content={() => <PartSheet part={s.part} onClose={() => {}} ghost />}
                  onDone={() => (s.phase === 'in' ? landed(s.key) : gone(s.key))}
                />
              )
            }
          >
            <PartSheet part={s.part} onClose={() => close(s.part)} landed={s.phase === 'still'} />
          </SheetDiv>
        ))}
      </div>
      <img className="cb-img cb-clip" src="/hero/clipboard-clip.webp" alt="" draggable={false} />
    </aside>
  );
}
