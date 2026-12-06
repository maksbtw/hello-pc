import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Cpu, Mouse } from 'lucide-react';
import { POINTS, labelFor, type Point, type PointNav } from './points';
import { APP_PATH } from './partPoints';

/**
 * The table's HUD (README: Navigation), fixed in the top-right corner, outside the moving
 * world. Two islands:
 * - the map: a tiny plan of every point laid out like the table, with "you are here" and
 *   what scrolling does from here. Hovering (or focusing) it grows it to half the screen,
 *   with each tile named; clicking a tile flies there.
 * - "To the computer", right under it: the one way out of any column.
 */

const xs = POINTS.map((p) => p.pos[0]);
const ys = POINTS.map((p) => p.pos[1]);
const MIN_X = Math.min(...xs);
const MAX_Y = Math.max(...ys);
const COLS = Math.max(...xs) - MIN_X + 1;
const ROWS = MAX_Y - Math.min(...ys) + 1;

/** Closed map: one tile per cell, CELL_W x CELL_H px plus the gap. */
const CELL_W = 22;
const CELL_H = 15;
// Closed, the map shows at most VIEW_COLS columns (cropped around where you are), so the
// island stays VIEW_COLS * CELL_W + 24 = 156 px wide however wide the table grows. Points
// that put UI in the top-right corner keep clear of it (ExplorePoint: right-[188px]).
// Opened, it shows the whole table.
const VIEW_COLS = Math.min(COLS, 6);
const VIEW_W = VIEW_COLS * CELL_W;
const FULL_W = COLS * CELL_W;

/** How far the closed map slides left so the current column sits mid-window. */
function cropOffset(point: Point) {
  const center = (point.pos[0] - MIN_X + 0.5) * CELL_W;
  return Math.min(Math.max(center - VIEW_W / 2, 0), FULL_W - VIEW_W);
}

const ZONE_TINT: Record<Point['zone'], string> = {
  landing: 'bg-text-dim/25 hover:bg-text-dim/40',
  journey: 'bg-accent-ink/30 hover:bg-accent-ink/45',
  components: 'bg-text-dim/15 hover:bg-text-dim/30',
  peripherals: 'bg-text-dim/15 hover:bg-text-dim/30',
};

export default function MapHud({
  current,
  path,
  nav,
}: {
  /** The point you're on, or flying to. */
  current: Point;
  /** Its URL (sub-URLs matter: journey steps). */
  path: string;
  nav: PointNav;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="pointer-events-none absolute right-4 top-4 z-30 flex flex-col items-end gap-2">
        <nav
          aria-label="Map of the table"
          className="glass pointer-events-auto rounded-xl p-3"
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
          onFocus={() => setOpen(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
          }}
        >
          <div
            className="relative overflow-hidden transition-[width,height] duration-200 ease-out"
            style={
              open
                ? { width: 'calc(50vw - 24px)', height: 'calc(50vh - 24px)' }
                : { width: VIEW_W, height: ROWS * CELL_H }
            }
          >
            <div
              className="absolute inset-y-0 left-0 transition-[width,transform] duration-200 ease-out"
              style={
                open
                  ? { width: '100%' }
                  : { width: FULL_W, transform: `translateX(${-cropOffset(current)}px)` }
              }
            >
              {POINTS.map((p) => {
                const here = p === current;
                return (
                  <div
                    key={p.path}
                    className={`absolute transition-[padding] duration-200 ${open ? 'p-1.5' : 'p-[2px]'}`}
                    style={{
                      left: `${((p.pos[0] - MIN_X) / COLS) * 100}%`,
                      top: `${((MAX_Y - p.pos[1]) / ROWS) * 100}%`,
                      width: `${100 / COLS}%`,
                      height: `${100 / ROWS}%`,
                    }}
                  >
                    <Link
                      to={p.path}
                      aria-label={p.label}
                      aria-current={here ? 'location' : undefined}
                      tabIndex={open ? 0 : -1}
                      onClick={() => setOpen(false)}
                      className={`flex h-full w-full items-center justify-center overflow-hidden rounded-[3px] font-ui transition-colors ${
                        here
                          ? 'bg-text-bright text-bg shadow-[0_0_10px_rgb(var(--lamp-rgb)/0.55)]'
                          : `${ZONE_TINT[p.zone]} text-text`
                      } ${open ? 'rounded-md' : ''}`}
                    >
                      <span
                        className={`truncate px-1 text-sm font-medium transition-opacity ${
                          open ? 'opacity-100 delay-150' : 'opacity-0'
                        }`}
                      >
                        {p.short ?? p.label}
                      </span>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>

          {!open && (
            <div className="mt-3 flex flex-col gap-1 font-ui" style={{ width: VIEW_W }}>
              <p className="text-sm font-medium text-text-bright" aria-live="polite">
                {labelFor(path)}
              </p>
              <ScrollHint dir="up" to={nav.up} />
              <ScrollHint dir="down" to={nav.down} />
            </div>
          )}
        </nav>

        {nav.home && (
          <Link
            to={APP_PATH}
            className="glass pointer-events-auto flex items-center gap-2 rounded-xl px-3 py-2 font-ui text-sm text-text transition-colors hover:text-text-bright"
          >
            <Cpu size={15} strokeWidth={1.9} aria-hidden />
            To the computer
          </Link>
        )}
      </div>

      {/* First screen only: say out loud that scrolling moves you. */}
      {current.path === '/start' && nav.down && (
        <div
          aria-hidden
          className="glass pointer-events-none absolute bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-pill px-4 py-2 font-ui text-sm text-text-muted"
        >
          <Mouse size={16} strokeWidth={1.8} />
          Scroll to explore
          <ArrowDown size={15} strokeWidth={1.9} className="animate-bounce" />
        </div>
      )}
    </>
  );
}

function ScrollHint({ dir, to }: { dir: 'up' | 'down'; to?: string }) {
  if (!to) return null;
  const Icon = dir === 'up' ? ArrowUp : ArrowDown;
  return (
    <Link
      to={to}
      className="flex items-center gap-1.5 text-xs text-text-dim transition-colors hover:text-text"
      aria-label={`Scroll ${dir}: ${labelFor(to)}`}
    >
      <Icon size={13} strokeWidth={1.9} aria-hidden />
      {labelFor(to)}
    </Link>
  );
}
