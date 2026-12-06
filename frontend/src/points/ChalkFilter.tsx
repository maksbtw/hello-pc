/**
 * The sheet's white pencil, as an SVG filter (`filter: url(#chalk)`): a slow warp, because the
 * hand isn't a ruler, and paper grain, because the pencil skips over the tooth of the paper.
 * Render it once on any page that uses it. Units are CSS px.
 */
export default function ChalkFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <filter id="chalk" x="-35%" y="-80%" width="170%" height="260%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="ink" />
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.95" result="tooth" />
        <feComposite in="ink" in2="tooth" operator="in" />
      </filter>
    </svg>
  );
}

/**
 * Real chalk on a slate (`filter: url(#chalk-board)`): the same warp, a coarser and harder
 * skip over the slate's tooth, and a little dust round every stroke. Units are CSS px.
 * `#chalk-board-fine` is the sheet's finer pencil, for the button: its shade stays an even wash.
 */
export function BoardChalkFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <filter id="chalk-board" x="-10%" y="-20%" width="120%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="11" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="ink" />
        <feTurbulence type="fractalNoise" baseFrequency="0.42" numOctaves="2" seed="5" result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.4 2.3" result="tooth" />
        <feComposite in="ink" in2="tooth" operator="in" result="chalk" />
        <feGaussianBlur in="chalk" stdDeviation="0.7" result="dust" />
        <feMerge>
          <feMergeNode in="dust" />
          <feMergeNode in="chalk" />
        </feMerge>
      </filter>
      <filter id="chalk-board-fine" x="-35%" y="-80%" width="170%" height="260%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="ink" />
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.95" result="tooth" />
        <feComposite in="ink" in2="tooth" operator="in" />
      </filter>
    </svg>
  );
}
