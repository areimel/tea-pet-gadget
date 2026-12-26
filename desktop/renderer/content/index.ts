/** The shared editing model. See README.md. */
export { COALESCE_MS, MAX_HISTORY, type PendingImages } from "./docState";
export { EditorFrame } from "./EditorFrame";
export { errorsFor, mapErrors } from "./errorMap";
export { useFieldError } from "./fieldRegistry";
export { ItemPicker } from "./ItemPicker";
export { itemLabel, itemRoute, SECTION_NAMES, type SectionId } from "./itemRoute";
export { changesSince, type SinceCheck } from "./staleness";
export { slugFrom } from "../../shared/edits/slug";
export { type ItemKind } from "./items";
export { type ContentDocApi, type SectionCommands, useContentDoc } from "./useContentDoc";
export { type ItemSelection, useContentItems, useContract, useItemSelection } from "./useContentItems";
export { typedNumber, valueIn, writeValue } from "../../shared/edits/values";
export { type BoundProps, useBoundValue, YamlColorField, YamlDropdown, YamlNumberField, YamlSwitch, YamlTextField } from "./YamlFields";
