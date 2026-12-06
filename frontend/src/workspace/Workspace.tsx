import { Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Route, Routes, useLocation, useNavigate, type Location } from 'react-router-dom';
import { POINTS, navFor, pointFor, type Point } from './points';
import { cameraTransform, cellStyle, durationFor, EASING, isPassedBy, type Vec } from './geometry';
import NotFound from '../points/NotFound';
import ChalkFilter from '../points/ChalkFilter';
import MatDecals, { MAT_AREA } from './MatDecals';
import MapHud from './MapHud';
import { isMapSearch } from './mapScreen';
import Overview, { preloadMiniatures, type OverviewPhase } from './Overview';
import { modelsLoading } from './modelsLoading';
import { useScrollNav } from './useScrollNav';
import { makeMatTileDataUrl, MAT_TILE_PX } from './matTile';
import './workspace.css';

/**
 * "Camera over a table" navigation (design: Maksym's prototype, ported from Next.js).
 *
 * Every URL is a fixed point on one big table; a URL change flies the camera there in a
 * straight line. The camera only pans, never stops halfway and can't be dragged. Mounted
 * once in App, so it never remounts on navigation.
 */

type Flight = {
  from: Point;
  to: Point;
  passed: Point[];
  /** Each end keeps the URL it had, so e.g. a simulation step stays on screen while leaving. */
  fromLocation: Location;
  toLocation: Location;
};

export default function Workspace() {
  const location = useLocation();
  const navigate = useNavigate();
  // undefined → unknown URL: camera stays, 404 on top. `?map` → the camera lifts off the
  // point (PROTOTYPE: Overview.tsx).
  const target = pointFor(location.pathname);

  // Opening a URL directly (or reloading) starts on that point, no animation.
  const [settled, setSettled] = useState<Point>(() => target ?? POINTS[0]);
  const [flight, setFlight] = useState<Flight | null>(null);

  // Baked once: the slightly-imperfect mat grid tile (Droga A). See matTile.ts.
  const [matTile] = useState(() => makeMatTileDataUrl());

  const rootRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef(new Map<string, HTMLDivElement>());
  const focusOnLand = useRef(false);
  /** Last URL seen while standing on `settled`. */
  const settledLocation = useRef(location);

  useEffect(() => {
    if (!flight && target === settled) settledLocation.current = location;
  }, [flight, target, settled, location]);

  // PROTOTYPE: the camera lifted off the table (Overview.tsx). 'open' while the URL has
  // `?map`; 'closing' plays the drop back; 'diving' flies into a picked screen, which is
  // mounted live from the click on (`contentIn` once its content is, `ready` once its models
  // are too), and we stand on it once the camera is down and it's ready.
  const wantsLift = !flight && !!target && target === settled && isMapSearch(location.search);
  const [lift, setLift] = useState<{
    phase: OverviewPhase;
    from: Point;
    to?: Point;
    contentIn?: boolean;
    ready?: boolean;
    down?: boolean;
  } | null>(null);
  useEffect(() => {
    if (wantsLift && !lift) setLift({ phase: 'open', from: settled });
    if (!wantsLift && lift?.phase === 'open') setLift({ ...lift, phase: 'closing' });
  }, [wantsLift, lift, settled]);

  // The dive's screen: once its content is in, wait for its 3D models (they start loading a
  // moment after mount, so a little first, then two quiet checks), at most a few seconds.
  const diveContentIn = lift?.phase === 'diving' && !!lift.contentIn;
  useEffect(() => {
    if (!diveContentIn) return;
    const start = performance.now();
    let calm = 0;
    const timer = window.setInterval(() => {
      const t = performance.now() - start;
      calm = t > 250 && !modelsLoading() ? calm + 1 : 0;
      if (calm >= 2 || t > 4000) {
        window.clearInterval(timer);
        setLift((l) => l && { ...l, ready: true });
      }
    }, 80);
    return () => window.clearInterval(timer);
  }, [diveContentIn]);

  // Down on the picked screen and it's ready: stand on it. One render: the URL, the camera
  // and 'landed' (the layer puts the live cell back before paint, then fades off).
  useEffect(() => {
    if (lift?.phase !== 'diving' || !lift.to || !lift.down || !lift.ready) return;
    const to = lift.to;
    navigate(to.path);
    setSettled(to);
    setLift({ ...lift, phase: 'landed' });
    focusOnLand.current = true;
  }, [lift, navigate]);

  // The miniatures are fetched ahead, so lifting the camera never waits for them.
  useEffect(preloadMiniatures, []);

  // 1) URL points elsewhere → plan a flight. While one is in the air we wait: the camera
  //    never stops mid-way. On landing this re-runs and flies to whatever the URL is *now*,
  //    so spamming links/back only ever goes to the latest destination (no queue).
  useEffect(() => {
    if (flight || !target || target === settled) return;
    const passed = POINTS.filter(
      (p) => p !== settled && p !== target && isPassedBy(settled.pos, target.pos, p.pos),
    );
    setFlight({
      from: settled,
      to: target,
      passed,
      fromLocation: settledLocation.current,
      toLocation: location,
    });
  }, [target, settled, flight, location]);

  // 2) Flight planned → both ends + skeletons are mounted. Wait two frames so the
  //    destination's first paint doesn't compete with the animation, then move.
  useLayoutEffect(() => {
    if (!flight) return;
    const world = worldRef.current!;
    const { from, to } = flight;
    let cancelled = false;
    const anims: Animation[] = [];

    const land = () => {
      if (cancelled) return;
      world.style.transform = cameraTransform(to.pos);
      settledLocation.current = flight.toLocation;
      focusOnLand.current = true;
      setSettled(to);
      setFlight(null);
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      land();
      return () => void (cancelled = true);
    }

    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        const opts: KeyframeAnimationOptions = {
          duration: durationFor(from.pos, to.pos),
          easing: EASING,
          fill: 'forwards',
        };
        // Only a transform moves (the mat texture lives in the world layer): the compositor
        // slides it, nothing is repainted per frame.
        anims.push(
          world.animate(
            [{ transform: cameraTransform(from.pos) }, { transform: cameraTransform(to.pos) }],
            opts,
          ),
        );
        anims[0].finished.then(
          () => {
            land();
            anims.forEach((a) => a.cancel()); // inline styles from land() take over
          },
          () => {},
        );
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      anims.forEach((a) => a.cancel());
    };
  }, [flight]);

  // After landing (not on first load), move keyboard/screen-reader focus to the new point.
  useEffect(() => {
    if (flight || !focusOnLand.current) return;
    focusOnLand.current = false;
    cellRefs.current.get(settled.path)?.focus({ preventScroll: true });
  }, [settled, flight]);

  const live: [Point, Location][] = flight
    ? [
        [flight.from, flight.fromLocation],
        [flight.to, flight.toLocation],
      ]
    : [[settled, target === settled ? location : settledLocation.current]];
  // A dive's screen is live from the click on, at its own URL.
  if (lift?.phase === 'diving' && lift.to) {
    live.push([lift.to, { pathname: lift.to.path, search: '', hash: '', state: null, key: 'dive' }]);
  }
  const camera = flight ? flight.from.pos : settled.pos;

  // Scroll / ↑↓ fly within the current column. Off from the moment the URL points
  // elsewhere until landing (incl. the render before the flight is planned), and on an
  // unknown URL.
  useScrollNav(
    rootRef,
    !flight && !lift && target && target === settled ? navFor(target, location.pathname) : null,
  );

  return (
    <div
      ref={rootRef}
      className="ws-root"
      data-moving={flight ? '' : undefined}
      // `?shot`: the screen's content alone, for its miniature (tools/overview/shots.mjs).
      data-shot={new URLSearchParams(location.search).has('shot') ? '' : undefined}
    >
      <div ref={worldRef} className="ws-world" style={{ transform: cameraTransform(camera) }}>
        {/* The mat texture, pinned to the table: it slides with the camera for free. */}
        <div
          className="ws-mat"
          style={{
            ...MAT_AREA,
            backgroundImage: matTile ? `url(${matTile})` : undefined,
            backgroundSize: `${MAT_TILE_PX}px ${MAT_TILE_PX}px`,
          }}
          aria-hidden
        />
        {/* PROTOTYPE: scattered "mess" on the working surface, seeded per cell. */}
        <MatDecals />
        {flight?.passed.map((p) => (
          <Cell key={`skeleton:${p.path}`} pos={p.pos} inert>
            <p.Skeleton />
            {!p.noMinimap && <MapHud current={p} path={p.path} nav={navFor(p, p.path)} />}
          </Cell>
        ))}
        {lift && (
          // Over the cell the camera is on: the one it lifted off, or the one it landed on.
          <div className="absolute h-full w-full" style={cellStyle((lift.phase === 'landed' ? settled : lift.from).pos)}>
            <Overview
              current={lift.from}
              phase={lift.phase}
              diveTo={lift.to}
              ready={lift.ready}
              matTile={matTile}
              // From the DOM, not cellRefs: the overview's layout effects run before the cells'
              // (inline) refs are attached again in the same commit.
              getCell={(p) =>
                rootRef.current?.querySelector<HTMLElement>(`.ws-cell[data-path="${CSS.escape(p.path)}"]`) ?? undefined
              }
              onClose={() => navigate(settledLocation.current.pathname)}
              onClosed={() => setLift(null)}
              onDive={(p) => setLift({ ...lift, phase: 'diving', to: p })}
              onDived={() => setLift((l) => l && { ...l, down: true })}
              onGone={() => setLift(null)}
            />
          </div>
        )}
        {live.map(([p, loc]) => (
          <Cell
            key={p.path}
            path={p.path}
            pos={p.pos}
            // Only the point you're standing on is interactive.
            inert={!!flight || !!lift}
            // A dive's screen shows once it's in; till then its shot lies there instead.
            veiled={lift?.phase === 'diving' && lift.to === p && !lift.ready}
            focusable
            cellRef={(el) => {
              if (el) cellRefs.current.set(p.path, el);
              else cellRefs.current.delete(p.path);
            }}
          >
            {/* Each cell sees its own URL (frozen while flying), not the global one.
                Lazily loaded windows show their skeleton until their chunk arrives. */}
            <Suspense fallback={<p.Skeleton />}>
              <Routes location={loc}>
                <Route path="*" element={<p.Component />} />
              </Routes>
              {lift?.phase === 'diving' && lift.to === p && (
                <OnMount run={() => setLift((l) => l && { ...l, contentIn: true })} />
              )}
            </Suspense>
            {/* Every screen has its own map, lying in the same corner of its cell, so it
                slides with the table in a flight instead of hovering over it. */}
            {!p.noMinimap && <MapHud current={p} path={loc.pathname} nav={navFor(p, loc.pathname)} />}
          </Cell>
        ))}
      </div>
      {/* The white pencil (filter: url(#chalk)) of the hero's sheet and the map, defined once. */}
      <ChalkFilter />
      {!target && <NotFound />}
    </div>
  );
}

/** Runs `run` once it's committed: inside a Suspense boundary, once the content is in. */
function OnMount({ run }: { run: () => void }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(run, []);
  return null;
}

function Cell({
  path,
  pos,
  inert,
  veiled,
  focusable,
  cellRef,
  children,
}: {
  path?: string;
  pos: Vec;
  inert: boolean;
  veiled?: boolean;
  focusable?: boolean;
  cellRef?: (el: HTMLDivElement | null) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  // React 18 doesn't know `inert` yet, so set the attribute directly.
  useLayoutEffect(() => {
    ref.current?.toggleAttribute('inert', inert);
  }, [inert]);

  return (
    <div
      ref={(el) => {
        ref.current = el;
        cellRef?.(el);
      }}
      className="ws-cell"
      data-path={path}
      data-veiled={veiled ? '' : undefined}
      style={cellStyle(pos)}
      tabIndex={focusable ? -1 : undefined}
      aria-hidden={inert ? true : undefined}
    >
      {children}
    </div>
  );
}
