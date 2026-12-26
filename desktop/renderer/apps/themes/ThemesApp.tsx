import { EmptyState } from "../../components/common/EmptyState";

export default function ThemesApp() {
  return (
    <div className="app-root themes">
      <EmptyState icon="palette" title="Screen themes" body="Editing the screen themes and title cards will be here." />
    </div>
  );
}
