import './simulation.css';

/**
  * The design-system lamp (Figma, node 9:532): a cord + a trapezoid shade
  * + a glowing horizontal bar with a halo + a realistic cone of light below
  * (a brighter core + a blurred surround).
 * status:
  *  - idle → flickers like a broken bulb (the user is typing)
  *  - off  → off (a moment after sending: "it's sent")
  *  - on   → lights up and shines steadily
 */

export type LampStatus = 'idle' | 'off' | 'on';

export default function Lamp({ status }: { status: LampStatus }) {
  const cls =
    status === 'idle'
      ? 'sim-lamp sim-lamp--flicker'
      : status === 'off'
        ? 'sim-lamp sim-lamp--off'
        : 'sim-lamp sim-lamp--on';

  return (
    <div aria-hidden className="sim-lamp-wrap">
      <div className={cls}>
        <div className="sim-lamp-cord" />
        <div className="sim-lamp-shade" />
        {/* light: flickers while computing */}
        <div className="sim-lamp-light">
          <div className="sim-lamp-beam" />
          <div className="sim-lamp-bar" />
        </div>
      </div>
    </div>
  );
}
