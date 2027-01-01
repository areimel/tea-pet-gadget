import { cn } from "../../utils/cn";

// Each block steps between full and half, a quarter turn after the one before. The opacities are the still
// picture under reduced motion (the animation replaces them while it runs).
const BLOCKS = ["", "opacity-60 [animation-delay:0.25s]", "opacity-25 [animation-delay:0.5s]", "opacity-25 [animation-delay:0.75s]"];

/** Four amber pixel blocks that light up in turn. Still and stepped under reduced motion. */
export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex flex-none items-center gap-[3px] align-middle" role="status" aria-label={label}>
      {BLOCKS.map((block, i) => (
        <span
          key={i} aria-hidden="true"
          className={cn("h-3 w-1.5 animate-pulse bg-amber-edge [animation-duration:1s] [animation-timing-function:steps(1,end)] motion-reduce:animate-none", block)}
        />
      ))}
      <span className="visually-hidden">{label}</span>
    </span>
  );
}
