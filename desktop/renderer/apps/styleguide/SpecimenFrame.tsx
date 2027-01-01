import type { ReactNode } from "react";

/** The ruled box a sheet's specimens sit in. It contains their layout, so a fixed overlay stays inside. */
export function SpecimenFrame({ children }: { children: ReactNode }) {
  return <div className="styleguide-frame">{children}</div>;
}
