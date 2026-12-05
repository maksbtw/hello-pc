import { useEffect, useMemo, useState, type ReactNode } from 'react';

import type {
  MouseStep,
  SsdStep,
  RamStep,
  CpuDecodeStep,
  TextEncodeStep,
  RasterStep,
  DisplayStep,
} from '../types/api';
import { stepMeta, type StepMeta } from '../data/steps';
import { useAppStore } from '../store/useAppStore';
import { BinaryCard, CharCard, HexByte, NumberCard } from './ui';

/** Dedicated views for the simulation steps (from the Figma template).
  *  Shared layout: graphic 1 (left) + text 1 (right) · large graphic (middle) · text 2 (bottom, left). */

const hex2 = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
const bin8 = (n: number) => (n & 0xff).toString(2).padStart(8, '0');
const addr8 = (n: number) => '0x' + n.toString(16).toUpperCase().padStart(8, '0');
const printable = (b: number) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : null);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

function StepLayout({
  graphic,
  meta,
  children,
}: {
  graphic: ReactNode;
  meta: StepMeta;
  children: ReactNode;
}) {
  const stepNo = stepMeta.findIndex((m) => m.id === meta.id) + 1;

  return (
    <div className="relative flex h-full flex-col">
      {/* step number in Roman numerals (top right corner) */}
      <span
        className="absolute right-0 top-0 text-5xl leading-none text-accent-ink/60"
        style={{ fontFamily: 'Georgia, "Times New Roman", "Noto Serif", serif' }}
      >
        {ROMAN[stepNo - 1] ?? stepNo}
      </span>

      {/* 1. text (top, left) */}
      <p className="pr-16 text-left font-ui text-base text-text-bright">{meta.descTop}</p>

      {/* 2. graphic 1 (under the text, centered): equal space above and below */}
      <div className="flex justify-center py-10">
        <div className="shrink-0">{graphic}</div>
      </div>

      {/* 3. large graphic (middle) */}
      <div className="flex flex-1 items-center justify-center pb-10">{children}</div>

      {/* 4. text (bottom, right) */}
      <p className="mt-6 whitespace-pre-line text-right font-ui text-base text-text-bright">
        {meta.descBottom}
      </p>
    </div>
  );
}

function ArrowRight() {
  return <span className="text-xl text-accent-ink">→</span>;
}

function ArrowDown({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-text-dim">
      <svg width="16" height="26" viewBox="0 0 16 26" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-accent-ink/70">
        <line x1="8" y1="2" x2="8" y2="19" strokeLinecap="round" />
        <path d="M3 14 L8 20 L13 14" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label && <span className="font-mono text-xs">{label}</span>}
    </div>
  );
}

function FileIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-text-soft">
      <path d="M4 2 h12 l6 6 v20 H4 Z" strokeLinejoin="round" />
      <path d="M16 2 v6 h6" strokeLinejoin="round" />
    </svg>
  );
}

function BlocksIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-text-soft">
      <rect x="3" y="4" width="20" height="6" rx="1.5" />
      <rect x="3" y="12" width="20" height="6" rx="1.5" />
      <rect x="3" y="20" width="20" height="6" rx="1.5" />
      <circle cx="7" cy="7" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="7" cy="15" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="7" cy="23" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function BytesIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" className="text-text-soft">
      <text x="2" y="13" fontFamily="monospace" fontSize="9" fill="currentColor">01</text>
      <text x="14" y="13" fontFamily="monospace" fontSize="9" fill="currentColor">10</text>
      <text x="2" y="25" fontFamily="monospace" fontSize="9" fill="currentColor">11</text>
      <text x="14" y="25" fontFamily="monospace" fontSize="9" fill="currentColor">00</text>
    </svg>
  );
}

function RamIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-text-soft">
      <rect x="2" y="8" width="22" height="13" rx="1.5" />
      <line x1="7" y1="11" x2="7" y2="18" />
      <line x1="11" y1="11" x2="11" y2="18" />
      <line x1="15" y1="11" x2="15" y2="18" />
      <line x1="19" y1="11" x2="19" y2="18" />
      <line x1="6" y1="21" x2="6" y2="24" />
      <line x1="20" y1="21" x2="20" y2="24" />
    </svg>
  );
}

function AddrIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-text-soft">
      <rect x="3" y="5" width="20" height="20" rx="2" />
      <line x1="3" y1="11" x2="23" y2="11" />
      <line x1="3" y1="17" x2="23" y2="17" />
      <circle cx="6.5" cy="8" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="6.5" cy="14" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="6.5" cy="20" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function CpuIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-text-soft">
      <rect x="7" y="9" width="12" height="12" rx="1.5" />
      <rect x="10.5" y="12.5" width="5" height="5" rx="0.5" />
      <line x1="10" y1="9" x2="10" y2="6" />
      <line x1="13" y1="9" x2="13" y2="6" />
      <line x1="16" y1="9" x2="16" y2="6" />
      <line x1="10" y1="24" x2="10" y2="21" />
      <line x1="13" y1="24" x2="13" y2="21" />
      <line x1="16" y1="24" x2="16" y2="21" />
      <line x1="7" y1="12" x2="4" y2="12" />
      <line x1="7" y1="18" x2="4" y2="18" />
      <line x1="19" y1="12" x2="22" y2="12" />
      <line x1="19" y1="18" x2="22" y2="18" />
    </svg>
  );
}

function InstrIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-text-soft">
      <path d="M7 10 l-3 5 l3 5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 10 l3 5 l-3 5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="14.5" y1="8" x2="11" y2="22" strokeLinecap="round" />
    </svg>
  );
}

function GlyphIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-text-soft">
      <path d="M8 22 L13 8 L18 22" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="10" y1="17" x2="16" y2="17" strokeLinecap="round" />
    </svg>
  );
}

function BitsIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" className="text-text-soft">
      <text x="3" y="13" fontFamily="monospace" fontSize="9" fill="currentColor">10</text>
      <text x="14" y="13" fontFamily="monospace" fontSize="9" fill="currentColor">01</text>
      <text x="3" y="25" fontFamily="monospace" fontSize="9" fill="currentColor">00</text>
      <text x="14" y="25" fontFamily="monospace" fontSize="9" fill="currentColor">11</text>
    </svg>
  );
}

function PixelIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.3" className="text-text-soft">
      <rect x="4" y="6" width="18" height="18" rx="1" />
      <line x1="10" y1="6" x2="10" y2="24" />
      <line x1="16" y1="6" x2="16" y2="24" />
      <line x1="4" y1="12" x2="22" y2="12" />
      <line x1="4" y1="18" x2="22" y2="18" />
      <rect x="10" y="12" width="6" height="6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ScreenIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-text-soft">
      <rect x="3" y="6" width="20" height="14" rx="1.5" />
      <line x1="10" y1="24" x2="16" y2="24" strokeLinecap="round" />
      <line x1="13" y1="20" x2="13" y2="24" />
    </svg>
  );
}

function SignalIcon() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.6" className="text-text-soft">
      <path d="M3 15 h4 l2 -7 l4 14 l3 -10 l2 3 h5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A small step card in the "what's happening" bar (one style across the simulation). */
function FlowCard({ icon, title, subtitle }: { icon: ReactNode; title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-border bg-bg2 px-4 py-3">
      {icon}
      <div>
        <div className="font-mono text-sm text-text">{title}</div>
        <div className="font-mono text-xs text-text-dim">{subtitle}</div>
      </div>
    </div>
  );
}

/* 1 · Mouse (step removed from the UI; kept so the Step union stays complete) */
export function MouseStepView({ step }: { step: MouseStep }) {
  return (
    <div className="flex flex-wrap gap-4">
      {step.bytes.map((b, i) => (
        <div key={i} className="flex flex-col items-center gap-2">
          <span className="font-ui text-xs text-text-dim">{step.labels[i] ?? `byte ${i}`}</span>
          <NumberCard dec={b} hex={`0x${hex2(b)}`} />
          <BinaryCard bits={bin8(b)} />
        </div>
      ))}
    </div>
  );
}

/* 2 · SSD: the word in capitals, an arrow from each letter to its bytes */
export function SsdStepView({ meta }: { step: SsdStep; meta: StepMeta }) {
  const text = useAppStore((s) => s.text);
  const chars = [...(text || 'Hello')];
  const enc = new TextEncoder();
  const byteCount = enc.encode(text || 'Hello').length;

  const graphic = (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <FlowCard
        icon={<FileIcon />}
        title="program"
        subtitle={`file on the SSD · ${byteCount} bytes`}
      />
      <ArrowRight />
      <FlowCard icon={<BlocksIcon />} title="read blocks" subtitle="the controller reads sectors" />
      <ArrowRight />
      <FlowCard icon={<BytesIcon />} title="byte stream" subtitle="data as numbers 0–255" />
    </div>
  );

  return (
    <StepLayout graphic={graphic} meta={meta}>
      <div className="flex flex-wrap items-start justify-center gap-x-10 gap-y-8">
        {chars.map((ch, i) => {
          const bytes = Array.from(enc.encode(ch));
          return (
            <div
              key={i}
              className="sim-rise flex flex-col items-center gap-3"
              style={{ animationDelay: `${i * 90}ms` }}
            >
              <span className="font-heading text-7xl leading-none text-text-bright">
                {ch === ' ' ? '␣' : ch}
              </span>
              <ArrowDown />
              <div className="flex gap-1.5">
                {bytes.map((v, j) => (
                  <HexByte key={j} value={v} active tone="green" />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </StepLayout>
  );
}

/* 3 · RAM: an Address | Hex | Dec | Meaning table, the text highlighted green */
export function RamStepView({ meta }: { step: RamStep; meta: StepMeta }) {
  // Data comes from the typed text (consistent with step I), not from a mock.
  const text = useAppStore((s) => s.text) || 'Hello';
  const textBytes = Array.from(new TextEncoder().encode(text));
  // Table rows: the text's bytes + two 0x00 bytes (end of text) for context.
  const flat = [
    ...textBytes.map((byte, i) => ({ addr: i, byte, on: true })),
    { addr: textBytes.length, byte: 0, on: false },
    { addr: textBytes.length + 1, byte: 0, on: false },
  ];

  const graphic = (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <FlowCard icon={<BytesIcon />} title="bytes from the drive" subtitle={`${textBytes.length} numbers in a row`} />
      <ArrowRight />
      <FlowCard icon={<RamIcon />} title="copy to RAM" subtitle="fast memory" />
      <ArrowRight />
      <FlowCard icon={<AddrIcon />} title="addressing" subtitle="every byte has an address" />
    </div>
  );

  return (
    <StepLayout graphic={graphic} meta={meta}>
      <div className="grid grid-cols-[auto_auto_auto_1fr] gap-x-6 gap-y-1 font-mono text-sm">
        <span className="font-ui text-xs text-text-dim">Address</span>
        <span className="font-ui text-xs text-text-dim">Hex</span>
        <span className="font-ui text-xs text-text-dim">Dec</span>
        <span className="font-ui text-xs text-text-dim">Meaning</span>
        {flat.map((f, i) => {
          const ch = printable(f.byte);
          return (
            <div
              key={f.addr}
              className={`sim-rise col-span-4 grid grid-cols-subgrid items-center rounded ${f.on ? 'bg-data-text/5' : ''}`}
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <span className={f.on ? 'text-text' : 'text-text-dim'}>{addr8(f.addr)}</span>
              <span className={f.on ? 'text-data-text' : 'text-text-dim'}>{hex2(f.byte)}</span>
              <span className={f.on ? 'text-data-bytes' : 'text-text-dim'}>{f.byte}</span>
              <span className={f.on ? 'text-text-muted' : 'text-text-dim'}>
                {f.on && ch ? `“${ch}”` : f.byte === 0 ? 'end of text' : 'other data'}
              </span>
            </div>
          );
        })}
      </div>
    </StepLayout>
  );
}

/* 4 · CPU: a program built from the text, one "print" instruction per character */
export function CpuDecodeStepView({ meta }: { step: CpuDecodeStep; meta: StepMeta }) {
  const text = useAppStore((s) => s.text) || 'Hello';
  const enc = new TextEncoder();
  const chars = [...text];

  // For each character: MOV AL, <byte> (B0 XX) + INT 0x21 (CD 21), "print a character".
  const allInstructions = chars.flatMap((ch, i) => {
    const code = enc.encode(ch)[0];
    const label = ch === ' ' ? '␣' : ch;
    return [
      { addr: i * 4, bytes: [0xb0, code], asm: `MOV AL, '${label}'`, ch: label },
      { addr: i * 4 + 2, bytes: [0xcd, 0x21], asm: 'INT 0x21', ch: label },
    ];
  });
  // Show at most 6 sample instructions (3 per column).
  const instructions = allInstructions.slice(0, 6);
  const more = allInstructions.length - instructions.length;
  const totalBytes = allInstructions.reduce((n, ins) => n + ins.bytes.length, 0);

  // "Now" moves through the instructions, as if the processor ran them in turn.
  const [currentIndex, setCurrentIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(
      () => setCurrentIndex((c) => (c + 1) % instructions.length),
      1800,
    );
    return () => clearInterval(id);
  }, [instructions.length]);

  const graphic = (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <FlowCard icon={<BytesIcon />} title="machine code" subtitle={`${totalBytes} bytes`} />
      <ArrowRight />
      <FlowCard icon={<CpuIcon />} title="decoder" subtitle="recognizes the command" />
      <ArrowRight />
      <FlowCard icon={<InstrIcon />} title="instruction" subtitle={`${allInstructions.length} commands`} />
    </div>
  );

  return (
    <StepLayout graphic={graphic} meta={meta}>
      <div className="w-full max-w-4xl">
      <div className="columns-2 gap-x-8">
        {instructions.map((ins, i) => {
          const current = i === currentIndex;
          return (
            <div
              key={i}
              className={`sim-rise mb-2 flex break-inside-avoid items-center gap-3 rounded-md border px-3 py-2.5 transition-all duration-700 ease-in-out ${
                current
                  ? 'sim-glow border-data-instructions bg-data-instructions/10'
                  : 'border-transparent opacity-50'
              }`}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <span className="w-20 shrink-0 font-mono text-sm text-text-soft">
                0x{ins.addr.toString(16).toUpperCase().padStart(4, '0')}
              </span>
              <div className="flex shrink-0 gap-1.5">
                {ins.bytes.map((b, j) => (
                  <HexByte key={j} value={b} active={current} size="lg" />
                ))}
              </div>
              <span className="text-text-dim">→</span>
              <span className="flex-1 whitespace-nowrap font-mono text-sm text-data-instructions">
                {ins.asm}
              </span>
              <span
                className={`inline-flex items-center rounded-pill border border-accent-ink/40 bg-accent px-2.5 py-0.5 font-mono text-xs text-accent-ink transition-opacity duration-700 ease-in-out ${
                  current ? 'opacity-100' : 'opacity-0'
                }`}
              >
                now
              </span>
            </div>
          );
        })}
      </div>
      {more > 0 && (
        <p className="mt-3 text-center font-mono text-xs text-text-dim">
          … and {more} more instructions for the remaining characters
        </p>
      )}
      </div>
    </StepLayout>
  );
}

/* 5 · UTF-8: 3 aligned rows: Characters / Numbers / Binary */
const CELL = 46;
const GAP = 12;

export function TextEncodeStepView({ meta }: { step: TextEncodeStep; meta: StepMeta }) {
  const cellW = (n: number) => n * CELL + (n - 1) * GAP;
  // Data from the typed text (consistent with the other steps).
  const text = useAppStore((s) => s.text) || 'Hello';
  const enc = new TextEncoder();
  const chars = [...text].map((char) => {
    const bytes = Array.from(enc.encode(char));
    return { char, bytes, binary: bytes.map((b) => bin8(b)) };
  });
  // Flat list of bytes (for the aligned rows + animation delays).
  const flatBytes = chars.flatMap((c) => c.bytes);

  const graphic = (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <FlowCard icon={<GlyphIcon />} title="character" subtitle="a letter of the text" />
      <ArrowRight />
      <FlowCard icon={<BytesIcon />} title="UTF-8" subtitle="a number 0–255" />
      <ArrowRight />
      <FlowCard icon={<BitsIcon />} title="bits" subtitle="8 zeros and ones" />
    </div>
  );

  let bi = 0; // byte index (for the animation stagger)
  return (
    <StepLayout graphic={graphic} meta={meta}>
      <div className="flex max-w-full flex-col gap-3 overflow-x-auto overflow-y-hidden pb-2">
        <div className="flex items-center" style={{ gap: GAP }}>
          <span className="w-24 shrink-0 font-ui text-xs text-text-dim">Characters</span>
          <div className="flex" style={{ gap: GAP }}>
            {chars.map((c, i) => (
              <div
                key={i}
                style={{ width: cellW(c.bytes.length), animationDelay: `${i * 90}ms` }}
                className="sim-rise flex"
              >
                <CharCard char={c.char} />
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center" style={{ gap: GAP }}>
          <span className="w-24 shrink-0 font-ui text-xs text-text-dim">Numbers (dec)</span>
          <div className="flex" style={{ gap: GAP }}>
            {chars.flatMap((c) =>
              c.bytes.map((b, j) => {
                const k = bi++;
                return (
                  <div
                    key={`${c.char}-${k}-${j}`}
                    style={{ width: CELL, animationDelay: `${300 + k * 70}ms` }}
                    className="sim-pop-flat"
                  >
                    <NumberCard dec={b} hex={`0x${hex2(b)}`} />
                  </div>
                );
              }),
            )}
          </div>
        </div>
        <div className="flex items-center" style={{ gap: GAP }}>
          <span className="w-24 shrink-0 font-ui text-xs text-text-dim">Bits</span>
          <div className="flex" style={{ gap: GAP }}>
            {flatBytes.map((b, k) => (
              <div
                key={`b-${k}`}
                style={{ width: CELL, animationDelay: `${600 + k * 70}ms` }}
                className="sim-bit"
              >
                <BinaryCard bits={bin8(b)} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </StepLayout>
  );
}

/* Rasterizing the whole text: one font gives the 0/1 pixels AND a smooth
      image with the same geometry (same font, origin and crop), so the
      smooth text lands 1:1 on the pixel grid. */
const RASTER_FONT_PX = 13;
function rasterizeText(text: string): { rows: number[][]; cols: number; smoothSrc: string } {
  if (typeof document === 'undefined') return { rows: [], cols: 0, smoothSrc: '' };
  const font = `bold ${RASTER_FONT_PX}px monospace`;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return { rows: [], cols: 0, smoothSrc: '' };
  ctx.font = font;
  const w = Math.max(1, Math.ceil(ctx.measureText(text).width) + 2);
  const h = RASTER_FONT_PX + 4;
  canvas.width = w;
  canvas.height = h;
  ctx.font = font;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#fff';
  ctx.fillText(text, 1, 2);
  const data = ctx.getImageData(0, 0, w, h).data;
  const full: number[][] = [];
  for (let y = 0; y < h; y++) {
    const row: number[] = [];
    for (let x = 0; x < w; x++) row.push(data[(y * w + x) * 4 + 3] > 110 ? 1 : 0);
    full.push(row);
  }
  // trim empty rows at the top/bottom (remember how many were cut from the top)
  const nonEmpty = (r: number[]) => r.some((v) => v === 1);
  let top = 0;
  let bottom = full.length;
  while (top < bottom && !nonEmpty(full[top])) top++;
  while (bottom > top && !nonEmpty(full[bottom - 1])) bottom--;
  const rows = full.slice(top, bottom);
  const rowCount = rows.length || 1;

  // Smooth version: the same text, font and origin, rendered at high
  // resolution over the cropped area (w × rowCount in source units).
  const ss = 8; // supersampling for sharpness
  const c2 = document.createElement('canvas');
  c2.width = w * ss;
  c2.height = rowCount * ss;
  const x2 = c2.getContext('2d');
  let color = '#eceef2';
  const probe = document.createElement('span');
  probe.className = 'text-text-bright';
  probe.style.cssText = 'position:absolute;opacity:0;pointer-events:none';
  document.body.appendChild(probe);
  color = getComputedStyle(probe).color || color;
  probe.remove();
  let smoothSrc = '';
  if (x2) {
    x2.scale(ss, ss);
    x2.font = font;
    x2.textBaseline = 'top';
    x2.fillStyle = color;
    x2.fillText(text, 1, 2 - top); // same origin, shifted by the trimmed rows
    smoothSrc = c2.toDataURL();
  }
  return { rows, cols: w, smoothSrc };
}

/* 6 · Rasterization: the whole text → a pixel grid, then a smooth fade into smooth text */
export function RasterStepView({ meta }: { step: RasterStep; meta: StepMeta }) {
  const text = useAppStore((s) => s.text) || 'Hello';
  const chars = [...text];
  const { rows, cols, smoothSrc } = useMemo(() => rasterizeText(text), [text]);
  const rowCount = rows.length;
  // Pixel size so the whole text fits in ~580 px.
  const cell = Math.max(4, Math.min(9, Math.floor(580 / Math.max(cols, 1))));
  const gridW = cols * cell;
  const gridH = rowCount * cell;

  // Loop: pixels (from the left) → smooth text (raster) → empty black → again.
  // The black box stays the whole time; only what's inside changes.
  const [cycle, setCycle] = useState(0);
  const [phase, setPhase] = useState<'pixels' | 'smooth' | 'out'>('pixels');
  useEffect(() => {
    setPhase('pixels');
    const popDur = cols * 14 + 650; // pixels lighting up (from the left) + the "pop"
    const holdSmooth = 1500; // hold the smooth text
    const holdBlack = 650; // empty black background
    const fade = 700; // opacity transition time
    const t1 = setTimeout(() => setPhase('smooth'), popDur);
    const t2 = setTimeout(() => setPhase('out'), popDur + fade + holdSmooth);
    const t3 = setTimeout(
      () => setCycle((c) => c + 1),
      popDur + fade + holdSmooth + fade + holdBlack,
    );
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [cycle, text, cols]);

  const graphic = (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <FlowCard icon={<GlyphIcon />} title="letters" subtitle={`${chars.length} characters`} />
      <ArrowRight />
      <FlowCard icon={<PixelIcon />} title="rasterization" subtitle="drawing with pixels" />
      <ArrowRight />
      <FlowCard icon={<ScreenIcon />} title="pixels" subtitle="1 = on, 0 = off" />
    </div>
  );

  return (
    <StepLayout graphic={graphic} meta={meta}>
      <div className="flex flex-col items-center gap-3">
        {/* black box: stays the whole time, a bigger margin round the text */}
        <div className="flex items-center justify-center rounded-lg border border-border bg-bg2 px-12 py-10">
          <div className="relative" style={{ width: gridW, height: gridH }}>
            {/* 1) pixels (from the left): shown first; they mount at the start of the cycle */}
            {phase !== 'out' && (
              <div
                key={cycle}
                className="absolute inset-0 grid transition-opacity duration-700 ease-in-out"
                style={{
                  gridTemplateColumns: `repeat(${cols}, ${cell}px)`,
                  opacity: phase === 'pixels' ? 1 : 0,
                }}
              >
                {rows.flatMap((row, y) =>
                  row.map((p, x) => (
                    <span
                      key={`${x}-${y}`}
                      className={p ? 'bg-text-bright sim-pop' : 'bg-transparent'}
                      style={{
                        width: cell,
                        height: cell,
                        ...(p ? { animationDelay: `${x * 14}ms` } : {}),
                      }}
                    />
                  )),
                )}
              </div>
            )}

            {/* 2) smooth text (raster): comes in over the pixels, then fades to black */}
            <img
              src={smoothSrc}
              alt={text}
              draggable={false}
              className="absolute inset-0 transition-opacity duration-700 ease-in-out"
              style={{ width: gridW, height: gridH, opacity: phase === 'smooth' ? 1 : 0 }}
            />
          </div>
        </div>

      </div>
    </StepLayout>
  );
}

/* 7 · Monitor: the rasterized text "prints" on the screen character by character */
export function DisplayStepView({ meta }: { step: DisplayStep; meta: StepMeta }) {
  const text = useAppStore((s) => s.text) || 'Hello';
  const { rows, cols, smoothSrc } = useMemo(() => rasterizeText(text), [text]);
  const rowCount = rows.length;
  const cell = Math.max(3, Math.min(5, Math.floor(280 / Math.max(cols, 1))));
  const gridW = cols * cell;
  const gridH = rowCount * cell;
  const screenW = gridW + 60;
  const screenH = Math.round(screenW * 0.6);

  // "Printing" on the monitor: the rasterized text appears character by character.
  const nchars = [...text].length || 1;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let id: ReturnType<typeof setTimeout>;
    const run = () => {
      setShown(0);
      let i = 0;
      const tick = () => {
        if (cancelled) return;
        i += 1;
        setShown(i);
        if (i < nchars) {
          id = setTimeout(tick, 240); // next character
        } else {
          id = setTimeout(run, 2000); // done → a short pause → again
        }
      };
      id = setTimeout(tick, 240);
    };
    run();
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [text, nchars]);
  const revealW = Math.round((shown / nchars) * gridW);

  const graphic = (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <FlowCard icon={<PixelIcon />} title="pixel image" subtitle="the result of rasterization" />
      <ArrowRight />
      <FlowCard icon={<SignalIcon />} title="video signal" subtitle="sent to the monitor" />
      <ArrowRight />
      <FlowCard icon={<ScreenIcon />} title="screen" subtitle="prints character by character" />
    </div>
  );

  return (
    <StepLayout graphic={graphic} meta={meta}>
      <div className="flex flex-col items-center gap-8">
        {/* monitor: a screen on a stand (scale ~1.2) */}
        <div className="flex flex-col items-center" style={{ transform: 'scale(1.2)', transformOrigin: 'center' }}>
          {/* monitor screen: real screen proportions (text centered) */}
          <div
            className="relative flex items-center justify-center overflow-hidden rounded-lg border-4 border-surface bg-black shadow-[0_0_40px_rgba(96,165,250,0.18)]"
            style={{ width: screenW, height: screenH }}
          >
            <div className="relative" style={{ width: gridW, height: gridH }}>
              {/* rasterized text revealed character by character (printing) */}
              <div
                className="absolute inset-y-0 left-0 overflow-hidden"
                style={{ width: revealW }}
              >
                <img
                  src={smoothSrc}
                  alt={text}
                  draggable={false}
                  style={{ width: gridW, height: gridH, maxWidth: 'none' }}
                />
              </div>
              {/* blinking cursor at the edge of the "print" */}
              <span
                className="sim-cursor absolute top-0 bg-text-bright"
                style={{ left: revealW + 2, width: Math.max(2, Math.round(cell * 0.6)), height: gridH }}
              />
            </div>
          </div>
          {/* neck */}
          <div className="bg-surface-overlay" style={{ width: Math.round(screenW * 0.14), height: Math.round(screenH * 0.16) }} />
          {/* stand (trapezoid), bigger */}
          <div
            className="rounded-sm bg-surface-overlay"
            style={{
              width: Math.round(screenW * 0.85),
              height: 16,
              clipPath: 'polygon(10% 0, 90% 0, 100% 100%, 0 100%)',
            }}
          />
        </div>
        <p className="font-ui text-sm text-text-dim">Done. Your text is on the screen.</p>
      </div>
    </StepLayout>
  );
}
