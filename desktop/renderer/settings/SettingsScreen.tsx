import { Field } from "../components/common/Field";
import { Switch } from "../components/common/Switch";
import { useSetting } from "../hooks/useSettings";
import { AboutSection } from "./AboutSection";
import { CliSection } from "./CliSection";
import { DataSection } from "./DataSection";
import { X11Field } from "./X11Field";
import "./settings.css";

function BehaviourSection() {
  const [notifications, setNotifications] = useSetting("notifications");
  return (
    <section className="settings-section" aria-labelledby="set-behaviour">
      <h2 id="set-behaviour">Behaviour</h2>
      <X11Field />
      <Field label="Notifications" hint="Show a system notification when something finishes or an update is available.">
        <Switch label="Notifications" checked={notifications} onChange={setNotifications} />
      </Field>
    </section>
  );
}

/** The `settings` route: one column of ruled sections. Quiet. */
export function SettingsScreen() {
  return (
    <div className="app-root settings">
      <div className="settings-sheet">
        <h1>Settings</h1>
        <BehaviourSection />
        <DataSection />
        <CliSection />
        <AboutSection />
      </div>
    </div>
  );
}
