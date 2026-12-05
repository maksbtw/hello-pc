import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { postSimulation } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import Lamp, { type LampStatus } from './Lamp';
import './simulation.css';

/**
  * Simulation entry screen (Anton, M1).
  * The user types a short text (max 12 code points) and clicks "Send".
  * While it computes, the lamp above flickers; once loaded it lights for ~1 s,
  * then it moves on to step 1.
 */

const MAX = 12;

// How long the lamp stays off after sending (minimum), how long it shines before the
// screen starts to disappear, and how long the "pull" into the light itself takes.
const OFF_MS = 1200;
const ON_HOLD_MS = 450;
const EXIT_MS = 700;

export default function SimulationEntry() {
  const navigate = useNavigate();
  const setResponse = useAppStore((s) => s.setResponse);
  const setText = useAppStore((s) => s.setText);
  const setCurrentStep = useAppStore((s) => s.setCurrentStep);
  const setUsedFallback = useAppStore((s) => s.setUsedFallback);

  const [value, setValue] = useState('');
  const [status, setStatus] = useState<LampStatus>('idle');
  const [leaving, setLeaving] = useState(false);

  // Count code points, not .length: "👋" is 1 character but 2 UTF-16 units.
  const count = [...value].length;
  const canSubmit = count > 0 && count <= MAX && status === 'idle';

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    // Hard limit: cut to MAX code points (pasting too).
    const clipped = [...e.target.value].slice(0, MAX).join('');
    setValue(clipped);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    // The lamp goes out: the "it's sent" signal.
    setStatus('off');
    const t0 = Date.now();

    const { data, usedFallback } = await postSimulation(value);
    setText(value);
    setResponse(data);
    setCurrentStep(1);
    setUsedFallback(usedFallback);

    // Stay off for at least OFF_MS, light the lamp, hold, then "pull" the
    // screen into the light (fade + zoom) and only then enter step 1.
    const wait = Math.max(0, OFF_MS - (Date.now() - t0));
    window.setTimeout(() => {
      setStatus('on');
      window.setTimeout(() => {
        setLeaving(true);
        window.setTimeout(() => navigate('/main-journey/step/1'), EXIT_MS);
      }, ON_HOLD_MS);
    }, wait);
  }

  const busy = status !== 'idle';

  return (
    <div className={`relative flex h-full ${leaving ? 'sim-entry--leaving' : ''}`}>
      {/* left: text + form */}
      <div className="flex w-1/2 flex-col justify-center px-16">
        <div className="w-full max-w-md">
          <h1 className="font-heading text-h2 text-text-bright">Send text through a computer</h1>

          <p className="mt-4 font-ui text-md text-text-muted">
            Type a short text and see what happens to it inside the computer, step by step, from
            the key all the way to the pixels on the screen.
          </p>

          <form onSubmit={handleSubmit} className="mt-10 flex w-full flex-col gap-3">
            <input
              type="text"
              value={value}
              onChange={handleChange}
              disabled={busy}
              placeholder="e.g. Hello"
              autoFocus
              spellCheck={false}
              aria-label="Text for the simulation"
              className="w-full glass-inner rounded-lg border border-transparent px-5 py-4 font-mono text-xl text-text placeholder:text-text-dim focus:border-accent-ink/60 focus:outline-none disabled:opacity-60"
            />

            <div className="flex w-full items-center justify-between font-mono text-sm text-text-dim">
              <span>{busy ? 'processing…' : 'max 12 characters'}</span>
              <span className={count === MAX ? 'text-accent-ink' : ''}>
                {count}/{MAX}
              </span>
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              className="mt-4 self-start rounded-md bg-accent px-8 py-3 font-ui font-semibold text-accent-on shadow-edge transition-colors hover:bg-accent-bright disabled:cursor-not-allowed disabled:opacity-40"
            >
              {status === 'idle' ? 'Send' : status === 'off' ? 'Sending…' : 'Done'}
            </button>
          </form>
        </div>
      </div>

      {/* right: lamp */}
      <div className="relative w-1/2">
        <Lamp status={status} />
      </div>
    </div>
  );
}
