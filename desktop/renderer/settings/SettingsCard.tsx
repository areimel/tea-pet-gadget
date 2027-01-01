import type { ReactNode } from "react";
import { SectionCard } from "../components/common/SectionCard";
import { SETTINGS_ROWS } from "./rows";

/** One group of settings: a titled card of ruled rows. */
export function SettingsCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SectionCard title={title}>
      <div className={SETTINGS_ROWS}>{children}</div>
    </SectionCard>
  );
}
