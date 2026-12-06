import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { POINTS, type Point } from './points';
import { MAP_PARAM, MapSheet } from './MapHud';
import type { Vec } from './geometry';

/**
 * The map's own screen (README: Navigation). It has no place of its own on the table: it is
 * laid down in the free cell nearest to the screen you open it from, and the camera flies
 * there like to any point. Its URL is that screen's plus `?map` (/ram?map), so Back closes
 * it, and so does Escape or clicking "you are here"; any other point flies straight there.
 */

const taken = new Set(POINTS.map((p) => p.pos.join(',')));

/** Neighbours by distance; on a tie: right, left, up, down, then the diagonals. */
const OFFSETS: Vec[] = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [2, 0], [-2, 0], [0, 2], [0, -2],
];

/** The free cell nearest to `pos`. */
function freeCellNear([x, y]: Vec): Vec {
  for (const [dx, dy] of OFFSETS) {
    const cell: Vec = [x + dx, y + dy];
    if (!taken.has(cell.join(','))) return cell;
  }
  return [x + 3, y];
}

// One map point per screen, made once, so the Workspace can compare points by identity.
const cache = new Map<string, Point>();

/** The map's screen when opened from `origin`. */
export function mapPointFor(origin: Point): Point {
  let point = cache.get(origin.path);
  if (!point) {
    point = {
      path: `map:${origin.path}`,
      pos: freeCellNear(origin.pos),
      label: 'Map',
      zone: origin.zone,
      nav: {}, // no scrolling off the map: leave it by a point, Escape or Back
      Component: () => <MapScreen origin={origin} />,
      Skeleton: MapScreenSkeleton,
      noMinimap: true,
    };
    cache.set(origin.path, point);
  }
  return point;
}

/** Is this URL a map's (e.g. /ram?map)? */
export const isMapSearch = (search: string) => new URLSearchParams(search).has(MAP_PARAM);

function MapScreen({ origin }: { origin: Point }) {
  // Inside its cell this is the URL it was opened with (Workspace freezes it per cell).
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // Escape takes you back where you opened it, while the map is the screen you're on.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMapSearch(window.location.search)) navigate(pathname);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navigate, pathname]);

  return (
    <div className="map-screen">
      <section className="map-screen-sheet" aria-label="Map of the table">
        <div className="map-screen-plan">
          <MapSheet current={origin} currentPath={pathname} />
        </div>
      </section>
    </div>
  );
}

function MapScreenSkeleton() {
  return (
    <div className="map-screen">
      <div className="map-screen-sheet" />
    </div>
  );
}
