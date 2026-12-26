/** A download bar; `percent` null draws the indeterminate one. */
export function ProgressBar({ label, percent }: { label: string; percent: number | null }) {
  return (
    <div className={`update-bar build-bar${percent === null ? " is-indeterminate" : ""}`} role="progressbar"
      aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined}>
      <span className="update-bar-fill" style={percent === null ? undefined : { width: `${percent}%` }} />
    </div>
  );
}
