/** The tea picker as the device would draw it, with the theme and pet in use. */
import { useContract } from "../../content";
import { ScreenPreview, useContentArt } from "../../preview";
import type { Tea } from "./teasModel";
import { teaPreview } from "./teasPreview";

export function TeaPreview({ tea }: { tea: Tea }) {
  const art = useContentArt();
  const { contract } = useContract();
  const data = teaPreview(contract, tea);
  if (!data || !art.props) return null;
  return (
    <section className="teas-preview" aria-label="Preview">
      <ScreenPreview {...art.props} screen={data.screen} slots={data.slots} circle={contract?.circle} bezel scale={1}
        label={`Preview of choosing ${tea.name} on the device`} />
      <p className="field-hint">Choosing this tea on the device. The place in the list and the number of steeps in this picture are examples.</p>
    </section>
  );
}
