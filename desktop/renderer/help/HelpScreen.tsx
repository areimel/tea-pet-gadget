import type { ReactNode } from "react";
import { SHELL_COMMANDS, keysOf } from "../../shared/commands";
import { NOT_FOUND, NOT_FOUND_TITLE } from "../apps/device/deviceText";
import { Button } from "../components/common/Button";
import { Kbd } from "../components/common/Kbd";
import { PageHeader } from "../components/common/PageHeader";
import { SectionCard } from "../components/common/SectionCard";
import { LINKS, OWN_BUILD, SECTION_HELP, SHARING, STEPS, STEPS_NOTE } from "./helpContent";

/** The key of a shell command, taken from the command table. */
function CommandKey({ id }: { id: string }) {
  const command = SHELL_COMMANDS.find((c) => c.id === id);
  const key = command && keysOf(command)[0];
  return key ? <Kbd k={key} /> : null;
}

function Paragraphs({ lines }: { lines: readonly string[] }) {
  return <Prose>{lines.map((line) => <p key={line}>{line}</p>)}</Prose>;
}

function Prose({ children }: { children: ReactNode }) {
  return <div className="flex max-w-[70ch] flex-col gap-2.5">{children}</div>;
}

export default function HelpScreen() {
  return (
    <div className="app-root overflow-y-auto p-6">
      <div className="mx-auto flex max-w-[720px] flex-col gap-6 px-[3px] pb-[9px]">
        <PageHeader title="Help" />
        <SectionCard title="Change, save, build, install">
          <Prose>
            <ol className="m-0 flex list-decimal flex-col gap-2.5 pl-5">
              {STEPS.map((step) => <li key={step.title}><strong>{step.title}.</strong> {step.text}</li>)}
            </ol>
            <p>{STEPS_NOTE}</p>
          </Prose>
        </SectionCard>
        <SectionCard title="What each section does">
          <Prose>
            <dl className="m-0 flex flex-col gap-2.5">
              {SECTION_HELP.map((section) => (
                <div key={section.id}>
                  <dt className="font-extrabold">{section.name}</dt>
                  <dd className="m-0">{section.text}</dd>
                </div>
              ))}
            </dl>
          </Prose>
        </SectionCard>
        <SectionCard title={NOT_FOUND_TITLE}><Paragraphs lines={[NOT_FOUND]} /></SectionCard>
        <SectionCard title="Your own build"><Paragraphs lines={OWN_BUILD} /></SectionCard>
        <SectionCard title="Sharing and art"><Paragraphs lines={SHARING} /></SectionCard>
        <SectionCard title="Links">
          <Prose>
            <ul className="m-0 flex list-none flex-col items-start gap-2.5 p-0">
              {LINKS.map((link) => (
                <li key={link.key}>
                  <Button
                    variant="link"
                    onClick={() => { window.app.invoke("links:open", link.key).catch((e: unknown) => console.warn("links:open failed:", e)); }}
                  >
                    {link.label}
                  </Button>
                </li>
              ))}
            </ul>
            <p>
              <CommandKey id="shell.help" /> opens this page. The list of keyboard shortcuts is under the “…” menu,
              or press <CommandKey id="shell.shortcuts" />.
            </p>
          </Prose>
        </SectionCard>
      </div>
    </div>
  );
}
