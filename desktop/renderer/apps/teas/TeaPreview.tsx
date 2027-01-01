/** The tea picker as the device would draw it, with the theme and pet in use. */
import { Hint } from "../../components/common/Hint";
import { SectionCard } from "../../components/common/SectionCard";
import { useContract } from "../../content";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { ScreenPreview, useContentArt } from "../../preview";
import type { Tea } from "../../../shared/edits/teas";
import { teaPreview } from "./teasPreview";

export function TeaPreview({ tea, index, count }: { tea: Tea; index: number; count: number }) {
  const art = useContentArt();
  const { contract } = useContract();
  const still = useReducedMotion();
  const data = teaPreview(contract, tea, index, count);
  if (!data || !art.props) return null;
  return (
    <SectionCard title="Preview">
      <div className="grid justify-items-center gap-2">
        <ScreenPreview {...art.props} screen={data.screen} slots={data.slots} circle={contract?.circle} bezel scale={1} still={still}
          label={`Preview of choosing ${tea.name} on the device`} />
        <Hint>Choosing this tea on the device.</Hint>
      </div>
    </SectionCard>
  );
}
