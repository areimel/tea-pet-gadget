import { Switch as SwitchRoot } from "../ui/switch";

interface Props {
  checked: boolean;
  label: string;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}

export function Switch({ checked, label, onChange, disabled }: Props) {
  return (
    <SwitchRoot className="switch" checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={label} title={label} />
  );
}
