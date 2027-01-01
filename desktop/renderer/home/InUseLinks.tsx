/** The pet and theme in use, drawn from their own files, each linking to its editor. */
import type { ReactNode } from "react";
import { Icon } from "../components/common/Icon";
import { useLoadedImage } from "../apps/pets/useLoadedImage";
import { itemRoute } from "../content/itemRoute";
import { itemsOfKind, type ItemKind } from "../content/items";
import { useContentItems } from "../content/useContentItems";
import { useContentArt } from "../preview/useContentArt";
import { useShell } from "../shell/ShellContext";
import { petThumb, themeSwatches } from "./inUseModel";

const BOX = 48;

function PetPicture({ url, pet }: { url: string | undefined; pet: unknown }) {
  const sheet = useLoadedImage(url);
  const thumb = sheet && petThumb(pet, sheet.width, sheet.height, BOX);
  if (!sheet || !thumb) return <Icon name="paw" size={36} />;
  const { grid, x, y, zoom } = thumb;
  // The frame is centred in the box.
  const left = (BOX - grid.frameW * zoom) / 2 - x * zoom;
  const top = (BOX - grid.frameH * zoom) / 2 - y * zoom;
  return (
    <span className="pixelated size-full bg-no-repeat" style={{
      backgroundImage: `url("${sheet.url}")`,
      backgroundPosition: `${left}px ${top}px`,
      backgroundSize: `${sheet.width * zoom}px ${sheet.height * zoom}px`,
      clipPath: `inset(${Math.max(0, (BOX - grid.frameH * zoom) / 2)}px ${Math.max(0, (BOX - grid.frameW * zoom) / 2)}px)`,
    }} />
  );
}

function ThemePicture({ theme }: { theme: unknown }) {
  const colors = themeSwatches(theme);
  if (colors.length === 0) return <Icon name="palette" size={36} />;
  return (
    <span className="grid size-full grid-cols-2">
      {colors.map((color, i) => <span key={i} style={{ background: color }} />)}
    </span>
  );
}

function InUseLink({ label, name, picture, onOpen }: { label: string; name: string; picture: ReactNode; onOpen(): void }) {
  return (
    <button type="button" className="press flex min-w-0 items-center gap-3 border-0 bg-cream px-3 py-2.5 text-left px-card"
      onClick={onOpen}>
      <span aria-hidden="true" className="grid size-12 flex-none place-items-center overflow-hidden bg-sand">{picture}</span>
      <span className="flex min-w-0 flex-1 flex-col leading-snug">
        <span className="text-sm font-semibold text-muted">{label}</span>
        <span className="truncate font-extrabold">{name}</span>
      </span>
      <span className="text-md font-bold underline decoration-2 underline-offset-4">Edit</span>
    </button>
  );
}

export function InUseLinks() {
  const { navigate } = useShell();
  const { items } = useContentItems();
  const art = useContentArt();
  const active = (kind: ItemKind) => itemsOfKind(items, kind).find((i) => i.active) ?? null;
  const open = (kind: ItemKind) => {
    const item = active(kind);
    const route = item && itemRoute(item.id);
    navigate({ type: "open", appId: kind === "pet" ? "pets" : "themes", recordId: route?.recordId ?? undefined });
  };
  return (
    // The padding is room for the cards' borders and green step.
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-5 px-[3px] pt-[3px] pb-[9px]">
      <InUseLink label="Pet" name={active("pet")?.name ?? ""} onOpen={() => open("pet")}
        picture={<PetPicture url={art.props?.images.petSheet} pet={art.props?.pet} />} />
      <InUseLink label="Theme" name={active("theme")?.name ?? ""} onOpen={() => open("theme")}
        picture={<ThemePicture theme={art.props?.theme} />} />
    </div>
  );
}
