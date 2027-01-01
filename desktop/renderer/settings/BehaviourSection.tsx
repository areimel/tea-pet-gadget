import { Field } from "../components/common/Field";
import { Switch } from "../components/common/Switch";
import { useSetting } from "../hooks/useSettings";
import { useWindowFrame } from "../hooks/useWindowFrame";
import { PIN_UNAVAILABLE } from "../shell/PinButton";
import { SettingsCard } from "./SettingsCard";
import { X11Field } from "./X11Field";

export function BehaviourSection() {
  const [notifications, setNotifications] = useSetting("notifications");
  const [keepOnTop, setKeepOnTop] = useSetting("keepOnTop");
  const [autoCheck, setAutoCheck] = useSetting("autoCheckUpdates");
  const { canKeepOnTop } = useWindowFrame();
  return (
    <SettingsCard title="Behaviour">
      <Field label="Notifications" hint="Show a system notification when something finishes or an update is available.">
        <Switch label="Notifications" checked={notifications} onChange={setNotifications} />
      </Field>
      <Field label="Keep on top" hint={canKeepOnTop ? "The window stays above other windows." : PIN_UNAVAILABLE}>
        <Switch label="Keep on top" checked={canKeepOnTop && keepOnTop} disabled={!canKeepOnTop} onChange={setKeepOnTop} />
      </Field>
      <X11Field />
      <Field label="Check for updates automatically" hint="Looks for a newer version of this app at start and once a day.">
        <Switch label="Check for updates automatically" checked={autoCheck} onChange={setAutoCheck} />
      </Field>
    </SettingsCard>
  );
}
