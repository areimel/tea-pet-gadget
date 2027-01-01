import type { UpdateState } from "../../shared/ipc/update";
import { dialogModel } from "../shell/updateViewModel";

/** The progress bar under About's update status: none when nothing runs, `value` null when it cannot be known. */
export function aboutProgress(s: UpdateState | null): { label: string; value: number | null } | null {
  switch (s?.phase) {
    case "checking": return { label: "Checking for updates", value: null };
    case "downloading": return { label: "Download progress", value: dialogModel(s).progress?.percent ?? null };
    case "verifying": return { label: "Verifying the download", value: null };
    case "installing": return { label: "Installing the update", value: null };
    default: return null;
  }
}
