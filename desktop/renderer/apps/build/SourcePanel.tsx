import type { WorkspaceState } from "../../../shared/ipc/build";
import { KeyValue, KeyValueList } from "../../components/common/KeyValue";

export function SourcePanel({ workspace }: { workspace: WorkspaceState }) {
  return (
    <>
      <KeyValueList>
        <KeyValue label="Firmware source">{workspace.sourceVersion}</KeyValue>
        <KeyValue label="Your firmware version">{workspace.firmwareVersion}</KeyValue>
      </KeyValueList>
      <p className="hint">
        A device running your own build does not update itself over WiFi. To get new firmware features, update this
        app, build again and install over USB.
      </p>
    </>
  );
}
