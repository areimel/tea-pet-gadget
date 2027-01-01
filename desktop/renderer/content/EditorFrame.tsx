/** The chrome every editor shares. Bound fields must be somewhere inside it. */
import type { ReactNode } from "react";
import { Button } from "../components/common/Button";
import { EmptyState } from "../components/common/EmptyState";
import { IconButton } from "../components/common/IconButton";
import { PageHeader } from "../components/common/PageHeader";
import { Spinner } from "../components/common/Spinner";
import { useHint, useShell } from "../shell/ShellContext";
import { cn } from "../utils/cn";
import { errorMessage } from "../utils/errorMessage";
import { Banner } from "./Banner";
import { FieldRegistryProvider } from "./fieldRegistry";
import { checkStatus } from "./statusLine";
import type { ContentDocApi, SectionCommands } from "./useContentDoc";

interface Props {
  title: string;
  doc: ContentDocApi;
  /** The same ids given to useContentDoc, for the tooltips. */
  commands: SectionCommands;
  /** An ItemPicker. */
  picker?: ReactNode;
  className?: string;
  children: ReactNode;
}

function Body({ doc, children }: { doc: ContentDocApi; children: ReactNode }) {
  const { toast, confirm } = useShell();
  if (doc.status === "loading") return <div className="grid place-items-center p-12"><Spinner label="Opening" /></div>;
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
      <div className={cn("app-root flex h-full min-h-0 flex-col", className)}>
        <div className="shrink-0 bg-meadow px-6 pt-5 pb-4 [@media(max-height:600px)]:pt-2 [@media(max-height:600px)]:pb-2">
          <PageHeader title={title}
            status={
              <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                {doc.dirty && <span className="editor-dirty font-extrabold text-bark">Unsaved changes</span>}
                <span className={`editor-check tone-${status.tone} text-(--tone-text)`} role="status">{status.text}</span>
              </div>
            }
            actions={<>
              <IconButton icon="undo" label={hint(commands.undo) || "Undo"} disabled={!doc.canUndo} onClick={doc.undo} />
              <IconButton icon="undo" className="[&_svg]:-scale-x-100" label={hint(commands.redo) || "Redo"}
                disabled={!doc.canRedo} onClick={doc.redo} />
              <Button size="md" icon="save" title={hint(commands.save)} disabled={!doc.dirty || doc.saving} onClick={() => void doc.save()}>
                {doc.saving ? "Saving" : "Save"}
              </Button>
            </>} />
        </div>
        {picker && <div className="shrink-0 border-y-3 border-bark bg-cream px-6 py-2.5 empty:hidden [@media(max-height:600px)]:py-1">{picker}</div>}
        <Banner warnings={doc.validation?.warnings ?? []} />
        <div className="tufts min-h-0 flex-1 overflow-auto"><Body doc={doc}>{children}</Body></div>
      </div>
    </FieldRegistryProvider>
  );
}
