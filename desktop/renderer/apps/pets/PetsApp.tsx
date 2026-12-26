import { EmptyState } from "../../components/common/EmptyState";

export default function PetsApp() {
  return (
    <div className="app-root pets">
      <EmptyState icon="paw" title="Pets" body="Editing the pets and choosing which one the build uses will be here." />
    </div>
  );
}
