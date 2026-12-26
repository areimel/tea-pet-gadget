import { EmptyState } from "../../components/common/EmptyState";

export default function TeasApp() {
  return (
    <div className="app-root teas">
      <EmptyState icon="cup" title="Tea presets" body="Editing the teas, their temperatures and steep times will be here." />
    </div>
  );
}
