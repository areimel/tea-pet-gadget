import { EmptyState } from "../../components/common/EmptyState";

export default function DeviceApp() {
  return (
    <div className="app-root device">
      <EmptyState icon="usb" title="Firmware installation" body="Connecting the gadget and installing firmware on it will be here." />
    </div>
  );
}
