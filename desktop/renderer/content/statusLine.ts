import type { ValidationResult } from "../../shared/ipc/content";
import type { SinceCheck } from "./staleness";

export interface CheckStatus { tone: "success" | "danger" | "muted"; text: string }

/** The one line about checking. Missing build tools is a calm note, never an error. */
export function checkStatus(
  s: { validation: ValidationResult | null; checking: boolean; checkError: string | null; dirty: boolean;
    sinceCheck: SinceCheck | null },
): CheckStatus {
  if (s.checking) return { tone: "muted", text: "Checking" };
  if (s.checkError) return { tone: "muted", text: `Could not check: ${s.checkError}` };
  const result = s.validation;
  if (!result) return { tone: "muted", text: "Not checked yet" };
  if (!result.ran) return { tone: "muted", text: "Checking needs the build tools: set them up in the Build section" };
  if (s.sinceCheck) return { tone: "muted", text: "Changed since the last check: save to check again" };
  const note = s.dirty ? " in the saved version" : "";
  const n = result.errors.length;
  if (n > 0) return { tone: "danger", text: `${n} ${n === 1 ? "problem" : "problems"}${note}` };
  return { tone: "success", text: s.dirty ? "Save to check your changes" : "No problems found" };
}
