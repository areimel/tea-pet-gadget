import { EmptyState } from "../../components/common/EmptyState";

export default function BuildApp() {
  return (
    <div className="app-root build">
      <EmptyState icon="hammer" title="Firmware build" body="Building firmware from your content will be here." />
    </div>
  );
}
