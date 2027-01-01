import { Field } from "../../../../components/common/Field";
import { FormDialog } from "../../../../components/common/FormDialog";
import { Segmented } from "../../../../components/common/Segmented";
import { Switch } from "../../../../components/common/Switch";
import { TextField } from "../../../../components/common/TextField";
import { Live } from "../../Live";
import type { CatalogueEntry } from "../../types";

const noop = () => {};
const save = async () => true;
const STATUS = [{ value: "active", label: "Active" }, { value: "paused", label: "Paused" }, { value: "archived", label: "Archived" }];

export const entry = {
  id: "form-dialog",
  title: "FormDialog",
  family: "overlays",
  source: "renderer/components/common/FormDialog.tsx",
  exports: ["FormDialog"],
  purpose: "A Dialog wrapped around one form, with Cancel and a primary save button in the footer and an optional Remove button. It owns the form element, the saving state and the save flow, so each edit dialog only supplies its fields.",
  useFor: [
    "Renaming or adding a pet animation (size sm, as AnimationList does).",
    "Making a copy of a tea or a pet item from the item picker (size sm, Make the copy).",
    "Any dialog whose job is to collect a few fields and save them in one step.",
  ],
  notFor: [
    "A dialog with no form, such as the shortcut help or the command palette: use Dialog directly.",
    "A yes or no question: call useShell().confirm. Settings changes: they save as you change them, with no dialog.",
    "Saving each field as it changes: this dialog saves once, from a draft, when the owner presses the primary button or Enter.",
  ],
  snippet: "<FormDialog\n  title=\"Rename animation\"\n  saveLabel=\"Save changes\"\n  invalid={draft.trim() === \"\"}\n  patch={() => (draft === name ? null : draft)}\n  onSave={onSave}\n  onClose={onClose}\n>\n  <TextField label=\"Name\" data-autofocus value={draft} onChange={setDraft} />\n</FormDialog>",
  specimens: [
    {
      label: "New record: no Remove button", wide: true,
      render: () => (
        <FormDialog inline title="Add an animation" saveLabel="Add animation" invalid={false} patch={() => ({})} onSave={save} onClose={noop} formClassName="form-grid">
          <TextField label="Name" value="Wave" onChange={noop} placeholder="Wave" />
          <TextField label="Frames" value="4" onChange={noop} placeholder="How many frames" />
          <TextField className="form-wide" label="Notes" value="Plays once the tea is ready" onChange={noop} />
        </FormDialog>
      ),
    },
    {
      label: "Edit with Remove", wide: true,
      render: () => (
        <FormDialog inline title="Edit animation" saveLabel="Save changes" invalid={false} patch={() => ({})} onSave={save} onRemove={noop} onClose={noop} formClassName="form-grid">
          <TextField label="Name" value="Wave" onChange={noop} />
          <TextField label="Frames" value="4" onChange={noop} />
          <TextField className="form-wide" label="Notes" value="Plays once the tea is ready" onChange={noop} />
        </FormDialog>
      ),
    },
    {
      label: "Invalid: Save disabled", wide: true,
      render: () => (
        <FormDialog inline title="Add an animation" saveLabel="Add animation" invalid patch={() => ({})} onSave={save} onClose={noop} formClassName="form-grid">
          <TextField label="Name" value="" onChange={noop} placeholder="Wave" />
          <TextField label="Frames" value="" onChange={noop} placeholder="How many frames" />
          <TextField className="form-wide" label="Notes" value="" error="Notes are required." onChange={noop} />
        </FormDialog>
      ),
    },
    {
      label: "Wide, with Field controls (Live)", wide: true,
      render: () => (
        <Live initial={{ status: "active", pinned: true, name: "Sencha" }}>
          {(v, set) => (
            <FormDialog inline title="Edit tea" size="lg" saveLabel="Save changes" invalid={v.name.trim() === ""} patch={() => ({})} onSave={save} onRemove={noop} removeLabel="Remove tea" onClose={noop} formClassName="form-grid">
              <TextField className="form-wide" label="Name" value={v.name} onChange={(name) => set({ ...v, name })} error={v.name.trim() === "" ? "A tea needs a name." : undefined} />
              <Field label="Status"><Segmented label="Status" options={STATUS} value={v.status} onChange={(status) => set({ ...v, status })} /></Field>
              <Field label="Pinned"><Switch checked={v.pinned} label="Keep on top" onChange={(pinned) => set({ ...v, pinned })} /></Field>
            </FormDialog>
          )}
        </Live>
      ),
    },
  ],
  notes: [
    "Every specimen here is shown in place with inline: no backdrop, no focus move. Never pass inline in a screen; the real dialog is modal like Dialog. The footer buttons do nothing on this page (onSave resolves true, onClose is empty).",
    "FormDialog owns: the form element (Enter submits through a hidden submit button), the saving flag (the primary button is disabled while onSave runs and a second submit is ignored), the footer (Remove at the start, then Cancel and the primary button) and the save flow: do nothing when invalid, close without saving when patch() returns null, otherwise await onSave(patch) and close only when it resolves true.",
    "The caller owns: the draft state (a useState of the fields, as the animation dialog does), the patch() function that turns the draft into only the changed fields (null for no change), the invalid flag, what onSave does with the patch and whether it shows its own error, and what Remove does (the screen asks through useShell().confirm and then close).",
    "Pass formClassName=\"form-grid\" for two equal columns; a child with form-wide spans both, and a TextArea spans both by itself. Put data-autofocus on the first field so the open dialog focuses it. The status and pinned rows use Field because Segmented and Switch have no label of their own.",
    "The invalid specimen shows the Save button disabled; while saving the same button disables, which is a moment too short to hold still in a static specimen.",
  ],
} satisfies CatalogueEntry;
