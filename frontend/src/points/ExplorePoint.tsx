import { useEffect, useRef, type CSSProperties } from 'react';
import { Minus, Plus } from 'lucide-react';
import ExploreScene, { zoomExplore } from '../three/ExploreScene';
import PartPanel from '../explore/PartPanel';
import meta from './explore-clipboard.json';

// the canvas ends a little before the clipboard's board (see clipboard.css), so the model is
// centred in the room the clipboard leaves
// the clipboard from the clip's top to the board's bottom, as parts of its image (see clipboard.css)
const SIZE = {
  '--cb-top': meta.clipTop,
  '--cb-span': meta.board.y + meta.board.h - meta.clipTop,
} as CSSProperties;
const CANVAS_RIGHT = `calc(var(--cb-edge) + ${(meta.board.w * meta.aspect).toFixed(4)} * var(--cb-size) + 8px)`;

/**
 * Window 3 [0, -2]: the ready 3D PC (scene) + its clipboard (PartPanel). Loaded lazily (see points.tsx)
 * so three.js stays out of the first download; its skeleton lives in Skeletons.tsx.
 *
 * The plain wheel moves the camera over the table like everywhere else, so the model
 * zooms with a trackpad pinch (ctrl+wheel) or the +/- buttons.
 */
export default function ExplorePoint() {
  const sceneRef = useRef<HTMLDivElement>(null);

  // Pinch: the browser reports it as ctrl+wheel. Claim it before it zooms the page.
  useEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomExplore(Math.exp(e.deltaY * 0.01));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <div className="explore relative h-full w-full" style={SIZE}>
      <div ref={sceneRef} className="absolute inset-y-0 left-0" style={{ right: CANVAS_RIGHT }}>
        <ExploreScene />
        <div className="absolute bottom-4 left-4 flex flex-col gap-1.5">
          <ZoomButton label="Zoom in" onClick={() => zoomExplore(0.8)}>
            <Plus size={17} strokeWidth={1.9} aria-hidden />
          </ZoomButton>
          <ZoomButton label="Zoom out" onClick={() => zoomExplore(1.25)}>
            <Minus size={17} strokeWidth={1.9} aria-hidden />
          </ZoomButton>
        </div>
      </div>
      <PartPanel />
    </div>
  );
}

function ZoomButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="glass flex h-10 w-10 items-center justify-center rounded-lg text-text transition-colors hover:text-accent-ink"
    >
      {children}
    </button>
  );
}
