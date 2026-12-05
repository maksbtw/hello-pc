import { useEffect, useRef, type ReactNode } from 'react';

import { parts } from '../data/parts';
import { stepMeta, type IconKey, type StepMeta } from '../data/steps';
import Scene from '../three/Scene';

// Default .glb model per part (from Max's catalog). Mouse removed from the steps.
const STEP_MODEL: Record<IconKey, string> = {
  mouse: '',
  ssd: 'ssd.glb',
  ram: 'ram-ddr4.glb',
  cpu: 'cpu.glb',
  gpu: 'gpu.glb',
  monitor: 'monitor-ips.glb',
};

// Model axis correction (radians): usually 0; kept in case a model
// needs rotating before the camera works.
const STEP_MODEL_ROTATION: Record<IconKey, [number, number, number]> = {
  mouse: [0, 0, 0],
  ssd: [0, 0, 0],
  ram: [0, 0, 0],
  cpu: [0, 0, 0],
  gpu: [0, 0, 0],
  monitor: [0, 0, 0],
};

// Default view (camera position + target) for each model, set so the
// "good" side shows at the start. Values from pcView() in DevTools.
// The base CAM is [2, 1.4, 2.4]; no entry → this default view.
type View = { camera: [number, number, number]; target: [number, number, number] };
const STEP_MODEL_VIEW: Partial<Record<IconKey, View>> = {
  ssd: { camera: [2.537, -0.574, -2.225], target: [0, 0, 0] },
  ram: { camera: [-1.936, -0.712, 2.732], target: [0, 0, 0] },
  cpu: { camera: [2.541, -0.549, -2.227], target: [0, 0, 0] },
  gpu: { camera: [-1.556, -1.504, 2.653], target: [0, 0, 0] },
  monitor: { camera: [-1.933, 0.579, -2.765], target: [0, 0, 0] },
};

/** The simulation screen shell, from the Figma template:
  *  top bar + 7-step bar + layout (left card | scene + description) + bottom bar. */

interface Props {
  index: number;
  meta: StepMeta;
  onPrev: () => void;
  onNext: () => void;
  onSelect: (n: number) => void;
  children: ReactNode; // body of the left card (the step view)
}

function EdgeArrow({
  dir,
  onClick,
  label,
  disabled,
}: {
  dir: 'left' | 'right';
  onClick: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      aria-label={label}
      className={`absolute top-1/2 z-20 -translate-y-1/2 transition ${
        dir === 'left' ? 'left-3' : 'right-3'
      } ${disabled ? 'cursor-not-allowed text-text-faint/25' : 'text-accent-ink/70 hover:text-accent-ink'}`}
    >
      <svg
        width="44"
        height="72"
        viewBox="0 0 24 48"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {dir === 'left' ? <path d="M16 6 L6 24 L16 42" /> : <path d="M8 6 L18 24 L8 42" />}
      </svg>
    </button>
  );
}

function StepDots({ index, total }: { index: number; total: number }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        const active = n === index;
        return (
          <span
            key={n}
            className={`h-1.5 rounded-pill transition-all duration-300 ease-out ${
              active ? 'w-5 bg-accent-ink' : 'w-1.5 bg-text-faint/50'
            }`}
          />
        );
      })}
    </div>
  );
}

// Width of a step carousel slot (px).
const SLOT = 380;

function StepRail({ index, onSelect }: { index: number; onSelect: (n: number) => void }) {
  const total = stepMeta.length;
  const active = index - 1; // 0-based

  return (
    <div className="flex flex-col items-center py-5">
      <StepDots index={index} total={total} />

      {/* Carousel: the whole track slides so the current step sits in the middle.
          Neighboring titles glide in and out and change scale. */}
      <div className="relative mt-3 h-12 w-full overflow-hidden">
        <div
          className="absolute left-1/2 top-0 flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(${-(active * SLOT + SLOT / 2)}px)` }}
        >
          {stepMeta.map((m, i) => {
            const isActive = i === active;
            const dist = Math.abs(i - active);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelect(i + 1)}
                style={{ width: SLOT, zIndex: isActive ? 2 : 1 }}
                className="flex shrink-0 flex-col items-center"
                aria-current={isActive ? 'step' : undefined}
              >
                <div
                  className="flex flex-col items-center transition-all duration-500 ease-out"
                  style={{
                    transform: `scale(${isActive ? 1 : 0.5})`,
                    opacity: dist > 1 ? 0 : isActive ? 1 : 0.55,
                  }}
                >
                  <h2 className="whitespace-nowrap font-heading text-3xl text-text-bright">
                    {m.title}
                  </h2>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function SimShell({ index, meta, onPrev, onNext, onSelect, children }: Props) {
  // Transition direction: next → enters from the right, back → from the left.
  const prevIndexRef = useRef(index);
  const back = index < prevIndexRef.current;
  useEffect(() => {
    prevIndexRef.current = index;
  }, [index]);

  return (
    <div className="sim-shell-enter relative flex h-full flex-col">
      <StepRail index={index} onSelect={onSelect} />

      <EdgeArrow dir="left" onClick={onPrev} label="Previous step" disabled={index === 1} />
      <EdgeArrow dir="right" onClick={onNext} label="Next step" />

      <div className="grid flex-1 grid-cols-[1.9fr_1fr] gap-5 overflow-y-auto overflow-x-hidden px-16 py-5">
        {/* left card: header + step body (animates when the step changes) */}
        <section className="glass flex flex-col overflow-hidden rounded-xl p-6">
          <div
            key={index}
            className={`flex flex-1 flex-col ${back ? 'sim-step-enter sim-step-enter--back' : 'sim-step-enter'}`}
          >
            <div className="min-h-0 flex-1">{children}</div>
          </div>
        </section>

        {/* right column: 3D model (no frame, rotatable) + just the text below */}
        <aside className="flex min-h-0 flex-col">
          <div className="min-h-0 flex-1">
            <Scene
              modelUrl={`/models/${STEP_MODEL[meta.icon]}`}
              rotation={STEP_MODEL_ROTATION[meta.icon]}
              view={STEP_MODEL_VIEW[meta.icon]}
            />
          </div>
          <div className="mt-4">
            <h2 className="font-heading text-lg text-text-bright">{meta.stageLabel}</h2>
            <p className="mt-2 font-ui text-base text-text-muted">{parts[meta.part].tagline}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
