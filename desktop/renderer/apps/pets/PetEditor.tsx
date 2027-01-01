/** The tabs of one pet, and the pictures they share. */
import { useState } from "react";
import { Segmented } from "../../components/common/Segmented";
import { valueIn, type ContentDocApi } from "../../content";
import { AnimationsTab } from "./AnimationsTab";
import { BasicsTab } from "./BasicsTab";
import { readImages } from "../../../shared/edits/pets";
import { ReactionsTab } from "./ReactionsTab";
import { gridOf } from "./sheetGrid";
import { useLoadedImage } from "./useLoadedImage";

type Tab = "basics" | "animations" | "reactions";

const TABS: { value: Tab; label: string }[] = [
  { value: "basics", label: "Basics" },
  { value: "animations", label: "Animations" },
  { value: "reactions", label: "Reactions and preview" },
];

export function PetEditor({ doc }: { doc: ContentDocApi }) {
  const [tab, setTab] = useState<Tab>("basics");
  const [animation, setAnimation] = useState<string | null>(null);
  const files = readImages(doc.value);
  const sheet = useLoadedImage(files.sheet ? doc.imageUrl(files.sheet) : undefined);
  const background = useLoadedImage(files.background ? doc.imageUrl(files.background) : undefined);
  const grid = sheet && gridOf(sheet.width, sheet.height,
    valueIn(doc.value, ["sprite", "frame", 0]), valueIn(doc.value, ["sprite", "frame", 1]));
  return (
    <div className="flex flex-col items-stretch gap-5 px-6 pt-4 pb-8">
      <div className="self-start">
      <Segmented label="Part of the pet to edit" options={TABS} value={tab} onChange={setTab} />
      </div>
      {tab === "basics" && <BasicsTab doc={doc} sheet={sheet} background={background} grid={grid} />}
      {tab === "animations" && <AnimationsTab doc={doc} sheet={sheet} grid={grid} selected={animation} onSelect={setAnimation} />}
      {tab === "reactions" && <ReactionsTab doc={doc} />}
    </div>
  );
}
