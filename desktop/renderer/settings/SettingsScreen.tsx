import { PageHeader } from "../components/common/PageHeader";
import { AboutSection } from "./AboutSection";
import { BehaviourSection } from "./BehaviourSection";
import { CliSection } from "./CliSection";
import { DataSection } from "./DataSection";

/** The `settings` route: one column of cards on the meadow ground. */
export function SettingsScreen() {
  return (
    <div className="app-root tufts overflow-y-auto">
      <div className="mx-auto flex max-w-[720px] flex-col gap-7 px-6 pt-6 pb-10">
        <PageHeader title="Settings" />
        <BehaviourSection />
        <DataSection />
        <CliSection />
        <AboutSection />
      </div>
    </div>
  );
}
