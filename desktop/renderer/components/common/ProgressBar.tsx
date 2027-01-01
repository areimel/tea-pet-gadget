export interface ProgressBarProps {
  /** What is progressing; read to screen readers, not shown. */
  label: string;
  /** Percent, 0 to 100, or null when it cannot be known. */
  value: number | null;
}

const BLOCKS = [0, 1, 2, 3, 4, 5, 6, 7];
const FILL = "block h-full bg-amber shadow-[inset_0_4px_0_var(--color-amber-light)]";

/** A 20px bar in a bark trough. With `value` null, blocks light in steps (still under reduced motion). */
export function ProgressBar({ label, value }: ProgressBarProps) {
  const percent = value === null ? null : Math.min(100, Math.max(0, value));
  return (
    <div className="h-5 w-full bg-bark p-1" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={percent === null ? undefined : Math.round(percent)}>
      {percent === null ? (
        <span className="flex h-full gap-1">
          {BLOCKS.map((i) => (
            <span key={i} className={`${FILL} flex-1 animate-pulse [animation-timing-function:steps(2,end)] motion-reduce:animate-none motion-reduce:even:invisible`}
              style={{ animationDelay: `${(i - BLOCKS.length) * 0.25}s` }} />
          ))}
        </span>
      ) : (
        <span className={FILL} style={{ width: `${percent}%` }} />
      )}
    </div>
  );
}
