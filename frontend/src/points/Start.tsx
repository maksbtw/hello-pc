import FlyLink from '../workspace/FlyLink';
import { SkBox, SkLine } from '../workspace/Skeleton';
import HeroBoard from './HeroBoard';
import HeroRetro from './HeroRetro';
import HeroPaperRender from './HeroPaperRender';
import PaperLink from './PaperLink';
import PcDrawing from './PcDrawing';
import ChalkFilter from './ChalkFilter';

/** Which hero the landing shows: the drawing sheet, the retro computer, or the motherboard. */
const HERO = 'paper' as 'paper' | 'retro' | 'board';

/** Landing window 1 [0, 0]: what this is + one way forward (down). */
export function Start() {
  if (HERO === 'paper') return <PaperStart />;
  if (HERO === 'retro') {
    return (
      <div className="relative h-full">
        <HeroRetro to="/about" />
      </div>
    );
  }
  return (
    <div className="relative flex h-full items-center justify-center px-8">
      <HeroBoard />
      <div className="relative flex flex-col items-center text-center">
        <h1 className="max-w-3xl font-heading text-h1 text-text-bright">
          See how a computer really works
        </h1>
        <p className="mt-5 max-w-xl font-ui text-md text-text-muted">
          Take a computer apart in 3D and follow your text on its way: from the key all the way to
          the pixels on the screen.
        </p>
        <FlyLink to="/about" variant="key" className="mt-10">
          Next
        </FlyLink>
      </div>
    </div>
  );
}

/** The drawing sheet: the title and what this is, written by hand beside the PC. */
function PaperStart() {
  return (
    <div className="relative h-full">
      <ChalkFilter />
      <HeroPaperRender>
        <div className="paper-intro left-[6%] top-[2%]">
          <PaperTitle />
          <p className="paper-desc">Take a computer apart in 3D and see what each part does.</p>
          <PaperLink to="/about" label="See what's inside" />
        </div>
        <PcDrawing className="-right-[3%] -top-[12%] h-[122%]" />
      </HeroPaperRender>
    </div>
  );
}

/** The sheet's title, underlined in red pencil from the start: the PC's build is the one thing that moves. */
function PaperTitle() {
  return (
    <h1 className="paper-title">
      See how a computer{' '}
      <span className="pt-mark">
        really works
        <svg className="pt-underline" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden>
          <path d="M1,4.6 C22,2.6 46,3.2 70,4 S93,5.4 99,3.6" />
          <path d="M9,10 C32,8.2 58,8 87,8.8" />
        </svg>
      </span>
    </h1>
  );
}

export function StartSkeleton() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-8">
      <SkLine className="h-12 w-[640px]" />
      <SkLine className="w-[480px]" />
      <SkBox className="mt-6 h-[62px] w-36 rounded-[14px]" />
    </div>
  );
}
