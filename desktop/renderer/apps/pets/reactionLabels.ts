/** Plain words for the contract's state and motion names; a name the app does not know is shown as it is. */

const STATES: Record<string, { label: string; detail: string }> = {
  idle: { label: "Waiting", detail: "No tea is steeping. Also used for every reaction left as \"Same as waiting\"." },
  brewing: { label: "While tea steeps", detail: "The timer is running." },
  almost_ready: { label: "Nearly ready", detail: "Shortly before the steep ends." },
  tea_ready: { label: "Tea is ready", detail: "The alert is going off." },
  session_done: { label: "All steeps done", detail: "After the last steep of a tea." },
  sleeping: { label: "Asleep", detail: "The screen has dimmed because nothing was touched for a while." },
  poked: { label: "When tapped (not used by the device yet)", detail: "Nothing on the device triggers this yet." },
};

const MOTIONS: Record<string, string> = { none: "Stays still", hop: "Hops", pace: "Walks side to side" };

const known = <T>(table: Record<string, T>, key: string): T | undefined =>
  Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;

export const stateLabel = (state: string): string => known(STATES, state)?.label ?? state;
export const stateDetail = (state: string): string => known(STATES, state)?.detail ?? "";
export const motionLabel = (motion: string): string => known(MOTIONS, motion) ?? motion;
