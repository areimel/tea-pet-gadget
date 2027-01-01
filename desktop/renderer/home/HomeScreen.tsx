/** Home: the virtual gadget beside what is not on the real one yet, the teas, and the pet and theme in use. */
import { useMemo } from "react";
import { Spinner } from "../components/common/Spinner";
import { useContentArt } from "../preview";
import { useShell } from "../shell/ShellContext";
import { gadgetTeas } from "../../shared/gadget";
import { ChangesCard } from "./ChangesCard";
import { gadgetIndex } from "./gadgetSession";
import { InUseLinks } from "./InUseLinks";
import { TeasCard } from "./TeasCard";
import { useHomeTeas } from "./useHomeTeas";
import { useVirtualGadget } from "./useVirtualGadget";
import { VirtualGadget } from "./VirtualGadget";

const petName = (pet: unknown): string => {
  const name = (pet as { name?: unknown } | null | undefined)?.name;
  return typeof name === "string" && name ? name : "Your pet";
};

export default function HomeScreen() {
  const home = useHomeTeas();
  const { navigate } = useShell();
  const art = useContentArt();
  const teas = useMemo(() => gadgetTeas(home.teas), [home.teas]);
  const selected = useMemo(() => gadgetIndex(home.teas, home.selected, gadgetTeas), [home.teas, home.selected]);
  const gadget = useVirtualGadget(teas, selected, petName(art.props?.pet));

  if (!home.loaded) {
    return <div className="app-root tufts grid place-items-center"><Spinner label="Opening your teas" /></div>;
  }
  return (
    <div className="app-root tufts overflow-y-auto">
      <div className="flex min-h-full flex-wrap content-center items-center justify-center gap-8 px-7 pt-6 pb-8">
        <VirtualGadget gadget={gadget} art={art.props} artProblem={art.problem}
          onOpenTeas={teas.length === 0 ? () => navigate({ type: "open", appId: "teas" }) : undefined} />
        <section aria-label="Your gadget" className="flex max-w-[540px] min-w-0 flex-[1_1_440px] flex-col gap-6">
          <ChangesCard home={home} />
          <TeasCard home={home} onTry={gadget.trySteep} />
          <InUseLinks />
        </section>
      </div>
    </div>
  );
}
