/** The chrome every editor shares. Bound fields must be somewhere inside it. */
import type { ReactNode } from "react";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { IconButton } from "../components/common/IconButton";
import { Spinner } from "../components/common/Spinner";
import { Toolbar } from "../components/common/Toolbar";
import { useHint, useShell } from "../shell/ShellContext";
import { cx } from "../utils/cx";
import { errorMessage } from "../utils/errorMessage";
import { FieldRegistryProvider, useBannerErrors } from "./fieldRegistry";
import { checkStatus } from "./statusLine";
import type { ContentDocApi, SectionCommands } from "./useContentDoc";
import "./content.css";

interface Props {
  title: string;
  doc: ContentDocApi;
  /** The same ids given to useContentDoc, for the tooltips. */
  commands: SectionCommands;
  /** An ItemPicker, for pets and themes. */
  picker?: ReactNode;
  className?: string;
  children: ReactNode;
}

function Banner({ warnings }: { warnings: string[] }) {
  const errors = useBannerErrors();
  if (errors.length === 0 && warnings.length === 0) return null;
  return (
    <ul className="editor-banner" aria-label="Problems">
      {errors.map((text, i) => <li key={`e${i}`} className="editor-banner-error">{text}</li>)}
      {warnings.map((text, i) => <li key={`w${i}`}>{text}</li>)}
    </ul>
  );
}

function Body({ doc, children }: { doc: ContentDocApi; children: ReactNode }) {
  const { toast, confirm } = useShell();
  if (doc.status === "loading") return <div className="editor-wait"><Spinner label="Opening" /></div>;
  if (doc.status === "failed") {
    return <EmptyState icon="warning" title="This could not be opened" body={doc.loadError ?? undefined}
      action={<Button onClick={() => void doc.reload()}>Try again</Button>} />;
  }
  if (!doc.parseError) return children;
  const reset = async () => {
    if (!doc.contentId) return;
    const ok = await confirm({ title: "Reset to the original?", body: "Your version of this file is lost.", confirmLabel: "Reset", danger: true });
    if (!ok) return;
    try {
      await window.app.invoke("content:reset", doc.contentId);
      await doc.reload();
      void doc.validate();
    } catch (e) {
      toast("error", errorMessage(e));
    }
  };
  return <EmptyState icon="warning" title="This file can't be read"
    body={`Line ${doc.parseError.line}: ${doc.parseError.message}`}
    action={<Button variant="danger" onClick={() => void reset()}>Reset to the original</Button>} />;
}

export function EditorFrame({ title, doc, commands, picker, className, children }: Props) {
  const hint = useHint();
  const status = checkStatus(doc);
  return (
    <FieldRegistryProvider doc={doc}>
      <div className={cx("app-root", "editor-frame", className)}>
        <Toolbar label={title} inset="page" end={<>
          <IconButton icon="chevronLeft" label={hint(commands.undo) || "Undo"} disabled={!doc.canUndo} onClick={doc.undo} />
          <IconButton icon="chevronRight" label={hint(commands.redo) || "Redo"} disabled={!doc.canRedo} onClick={doc.redo} />
          <Button icon="save" title={hint(commands.save)} disabled={!doc.dirty || doc.saving} onClick={() => void doc.save()}>
            {doc.saving ? "Saving" : "Save"}
          </Button>
        </>}>
          <h3>{title}</h3>
          {doc.dirty && <span className="label editor-dirty">Unsaved changes</span>}
          <span className={`editor-check tone-${status.tone}`} role="status">{status.text}</span>
        </Toolbar>
        {picker && <div className="editor-picker">{picker}</div>}
        <Banner warnings={doc.validation?.warnings ?? []} />
        <div className="editor-body"><Body doc={doc}>{children}</Body></div>
      </div>
    </FieldRegistryProvider>
  );
}
