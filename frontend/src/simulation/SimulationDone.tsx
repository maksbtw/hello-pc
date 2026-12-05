import { useNavigate } from 'react-router-dom';

import { useAppStore } from '../store/useAppStore';

/**
  * Final screen: an M1 PLACEHOLDER.
  * The full summary of the data's journey comes in M2.
 */

export default function SimulationDone() {
  const navigate = useNavigate();
  const text = useAppStore((s) => s.text);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="font-heading text-h2 text-text-bright">Done</h1>
      <p className="max-w-md font-ui text-md text-text-muted">
        Your text {text ? <span className="font-mono text-accent-ink">“{text}”</span> : null} has made
        the whole trip through the computer, from the key to the pixels.
      </p>

      <div className="mt-2 flex gap-4 font-ui text-sm">
        <button
          onClick={() => navigate('/simulation')}
          className="rounded-md bg-accent px-6 py-3 font-semibold text-accent-on shadow-edge hover:bg-accent-bright"
        >
          Try again
        </button>
        <button
          onClick={() => navigate('/explore')}
          className="glass-inner rounded-md px-6 py-3 text-text-muted hover:text-text"
        >
          Go to the demo
        </button>
      </div>
    </div>
  );
}
