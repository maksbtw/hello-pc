import { lazy, Suspense, useState, type ReactNode } from 'react';
import { parts, type PartName, type PartType } from '../data/parts';
import { useAppStore } from '../store/useAppStore';
import FlyLink from '../workspace/FlyLink';
import { SkBox, SkLine } from '../workspace/Skeleton';

// The 3D view pulls in three.js: a separate chunk, loaded when a part point mounts.
const PartModelView = lazy(() => import('../three/PartModelView'));

/**
 * PROTOTYPE component/peripheral points. They show how a part point works, not final
 * content:
 * - top: what the part is (description + facts, from data/parts.ts),
 * - below: its types, each with its 3D model (drag to rotate); a type with its own deeper
 *   point (row 2) gets a "Go deeper" link.
 * Moving is vertical only (scroll / the HUD, see useScrollNav): row 1 ↔ row 2, up = back
 * to the computer. Nothing here links sideways to another column.
 */

/** Frame shared by every part point: zone + title on the left, content below. */
function PartFrame({
  zone,
  title,
  tagline,
  children,
}: {
  zone: string;
  title: string;
  tagline: string;
  children: ReactNode;
}) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-center gap-8 px-24 py-14">
        <header>
          <p className="font-mono text-sm uppercase tracking-wider text-accent-ink">{zone}</p>
          <h1 className="mt-2 font-heading text-h2 text-text-bright">{title}</h1>
          <p className="mt-2 max-w-2xl font-ui text-md text-text-muted">{tagline}</p>
        </header>
        {children}
      </div>
    </div>
  );
}

function Facts({ facts }: { facts: string[] }) {
  return (
    <ul className="space-y-1.5">
      {facts.map((f) => (
        <li key={f} className="flex gap-2 font-ui text-sm text-text-muted">
          <span className="mt-2 h-1 w-1 flex-none rounded-full bg-accent-ink" aria-hidden />
          {f}
        </li>
      ))}
    </ul>
  );
}

/** The type's 3D model in a fixed-height box (empty while it loads). */
function ModelBox({ part, typeId, className }: { part: PartName; typeId: string; className: string }) {
  return (
    <div className={`glass-inner overflow-hidden rounded-lg ${className}`}>
      <Suspense fallback={null}>
        <PartModelView part={part} typeId={typeId} />
      </Suspense>
    </div>
  );
}

function TypeCard({ part, type, deeper }: { part: PartName; type: PartType; deeper?: string }) {
  const params = Object.entries(type.parameters).slice(0, 3);
  return (
    <article className="glass flex flex-col gap-3 rounded-xl p-5">
      <ModelBox part={part} typeId={type.id} className="h-40" />
      <h3 className="font-heading text-lg text-text-bright">{type.name}</h3>
      <p className="font-ui text-sm text-text-muted">{type.tagline}</p>
      <dl className="mt-1 space-y-1">
        {params.map(([k, v]) => (
          <div key={k} className="flex gap-3 font-ui text-xs">
            <dt className="w-28 flex-none text-text-dim">{k}</dt>
            <dd className="text-text-muted">{v}</dd>
          </div>
        ))}
      </dl>
      {deeper && (
        <FlyLink to={deeper} variant="glass" className="mt-auto self-start">
          Go deeper
        </FlyLink>
      )}
    </article>
  );
}

/** A row-1 part point: the part, its types, its journey stop. */
export function ComponentPoint({
  part,
  zone,
  title,
  deeper = {},
  children,
}: {
  part: PartName;
  zone: string;
  title?: string;
  /** Type id → path of its deeper (row 2) point. */
  deeper?: Record<string, string>;
  /** Extra content under the types (e.g. a deeper dive that isn't a type). */
  children?: ReactNode;
}) {
  const level = useAppStore((s) => s.level);
  const p = parts[part];
  return (
    <PartFrame zone={zone} title={title ?? p.title} tagline={p.tagline}>
      <section className="grid grid-cols-[1fr_1fr] gap-10">
        <p className="font-ui text-md text-text">{p.description[level]}</p>
        <Facts facts={p.facts.slice(0, 3)} />
      </section>
      <section>
        <h2 className="mb-3 font-heading text-sm text-text-dim">Types</h2>
        <div className={`grid gap-4 ${p.types.length > 2 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {p.types.map((t) => (
            <TypeCard key={t.id} part={part} type={t} deeper={deeper[t.id]} />
          ))}
        </div>
      </section>
      {children}
    </PartFrame>
  );
}

/** /cpu-decode: the processor; its row-2 dive is a topic (text as numbers), not a type. */
export function CpuDecodePoint() {
  return (
    <ComponentPoint part="CPU" zone="components" title="Processor: decode">
      <div className="glass flex items-center justify-between gap-6 rounded-xl px-6 py-4">
        <p className="font-ui text-base text-text-muted">
          Before it can decode anything, the processor needs your text as numbers.
        </p>
        <FlyLink to="/cpu-text-as-number" variant="glass">
          Go deeper
        </FlyLink>
      </div>
    </ComponentPoint>
  );
}

/** A row-2 point that dives into one type of a part (e.g. /hdd under /ssd). */
export function TypeDivePoint({
  part,
  typeId,
  zone,
  back,
}: {
  part: PartName;
  typeId: string;
  zone: string;
  /** The row-1 point above, reachable from the content too. */
  back: { to: string; label: string };
}) {
  const level = useAppStore((s) => s.level);
  const type = parts[part].types.find((t) => t.id === typeId)!;
  return (
    <PartFrame zone={zone} title={type.name} tagline={type.tagline}>
      <section className="grid grid-cols-[1fr_1fr] gap-10">
        <div className="flex flex-col gap-5">
          <p className="font-ui text-md text-text">{type.description[level]}</p>
          <Facts facts={type.facts} />
        </div>
        <div className="glass flex flex-col gap-4 self-start rounded-xl p-5">
          <ModelBox part={part} typeId={typeId} className="h-64" />
          <dl className="space-y-2">
            {Object.entries(type.parameters).map(([k, v]) => (
              <div key={k} className="flex gap-3 font-ui text-sm">
                <dt className="w-36 flex-none text-text-dim">{k}</dt>
                <dd className="text-text-muted">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <FlyLink to={back.to} variant="glass" className="self-start">
        {back.label}
      </FlyLink>
    </PartFrame>
  );
}

/** Row 2 under /cpu-decode: your text as the numbers the CPU actually sees (UTF-8). */
export function TextAsNumberPoint() {
  const [text, setText] = useState('Aą é😀');
  const encoder = new TextEncoder();
  const chars = Array.from(text).slice(0, 8);
  return (
    <PartFrame
      zone="components · CPU"
      title="Text as numbers"
      tagline="To the processor your text is just numbers: every character has a code, stored as 1–4 bytes (UTF-8)."
    >
      <label className="flex flex-col gap-2 font-ui text-sm text-text-dim">
        Type something
        <input
          value={text}
          maxLength={16}
          onChange={(e) => setText(e.target.value)}
          className="glass-inner w-96 rounded-md px-4 py-2.5 font-mono text-lg text-text-bright outline-none focus:ring-2 focus:ring-accent"
        />
      </label>
      <div className="flex flex-wrap gap-3">
        {chars.map((ch, i) => {
          const bytes = Array.from(encoder.encode(ch));
          return (
            <div key={i} className="glass flex min-w-28 flex-col items-center gap-1.5 rounded-xl px-4 py-3">
              <span className="font-mono text-2xl text-text-bright">{ch === ' ' ? '␣' : ch}</span>
              <span className="font-mono text-xs text-accent-ink">
                U+{ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}
              </span>
              <span className="font-mono text-xs text-text-muted">
                {bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')}
              </span>
              <span className="font-ui text-[11px] text-text-dim">
                {bytes.length} byte{bytes.length > 1 ? 's' : ''}
              </span>
            </div>
          );
        })}
      </div>
      <FlyLink to="/cpu-decode" variant="glass" className="self-start">
        Back to the processor
      </FlyLink>
    </PartFrame>
  );
}

export function PartPointSkeleton() {
  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col justify-center gap-8 px-24">
      <div className="flex flex-col gap-3">
        <SkLine className="w-40" />
        <SkLine className="h-10 w-80" />
        <SkLine className="w-[520px]" />
      </div>
      <div className="grid grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <SkBox key={i} className="h-80" />
        ))}
      </div>
      <SkBox className="h-20" />
    </div>
  );
}
