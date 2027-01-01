import { event, invoke } from "./define";

export type ContentId = "teas" | "title" | `pet:${string}` | `theme:${string}`;

const SLUG = "[a-z][a-z0-9_]{0,23}";
const CONTENT_SLUG = new RegExp(`^${SLUG}$`);
const CONTENT_ID = new RegExp(`^(teas|title|(pet|theme):${SLUG})$`);
// CREDITS.md is the one upper-case file name an item holds.
const FILE_NAME = /^([a-z0-9_-]{1,40}\.(png|yaml|md)|CREDITS\.md)$/;

/** A pet or theme folder name, as content:duplicate takes it. */
export const isContentSlug = (x: unknown): x is string => typeof x === "string" && CONTENT_SLUG.test(x);
export const isContentId = (x: unknown): x is ContentId => typeof x === "string" && CONTENT_ID.test(x);
/** A document or image name inside an item's folder: no path separators, so it cannot leave the folder. */
export const isContentFileName = (x: unknown): x is string => typeof x === "string" && FILE_NAME.test(x);

export interface ContentItem {
  id: ContentId; name: string;
  origin: "stock" | "edited" | "added";
  stockChanged: boolean;            // edited, and the stock version changed since
  active: boolean;                  // the pet or theme the build uses; always true for teas and title
  document: string;                 // the editable YAML: "teas.yaml", "pet.yaml", "theme.yaml", "title-sequence.yaml"
  otherDocuments: string[];         // read-only: "font.yaml", "CREDITS.md", ...
  images: string[];                 // PNG names in the item's folder
}
export interface ContentDoc { text: string; revision: string }
export interface ImageWrite { name: string; data: Uint8Array }
export interface PickedPng { name: string; data: Uint8Array; width: number; height: number }
export interface ValidationError { file: string; contentId: ContentId | null; keyPath: string; message: string }
export interface ValidationResult { ok: boolean; errors: ValidationError[]; warnings: string[]; ran: boolean } // ran false: Python not installed yet
export interface Contract {            // printed by scripts/print_contract.py; shape owned by that script
  screens: string[]; slots: string[]; slotExamples: Record<string, string>; actions: string[];
  elementTypes: Record<string, { required: string[]; optional: string[] }>; aligns: string[];
  petStates: string[]; petMotions: string[];
  canvas: number; circle: { center: number; radius: number };
  maxLabelChars: number; maxNoticeChars: number; noticeLines: number;
}

/** What the content is compared with: the last firmware installed from here, else the stock content. */
export interface Baseline {
  from: "installed" | "stock";
  version: string | null;            // of the installed firmware
  installedAt: number | null;        // milliseconds
  teas: string;                      // teas.yaml text of the baseline
  pet: ContentId | null;             // in use in the baseline
  theme: ContentId | null;
  changedItems: ContentId[];         // the in-use pet, theme or title where it differs now from the baseline
  sourceChanged: boolean;            // the app's bundled firmware source is not the one that was installed
  /**
   * False after installing an official release that is not the bundled source's version: the app does not
   * hold its content, so the fields above are the bundled original content (and sourceChanged is true).
   */
  contentKnown: boolean;
}

export const contentIpc = {
  "content:list": invoke<[], ContentItem[]>(),
  "content:read": invoke<[ContentId], ContentDoc>(),                       // the editable document
  "content:read-other": invoke<[ContentId, name: string], string>(),       // a read-only document
  "content:read-image": invoke<[ContentId, name: string], Uint8Array>(),
  "content:write": invoke<[ContentId, text: string, revision: string, images: ImageWrite[]], ContentDoc>(), // atomic; refuses a stale revision
  "content:pick-png": invoke<[], PickedPng | null>(),                      // dialog in main; writes nothing
  "content:duplicate": invoke<[ContentId, newId: string], ContentId>(),    // pets and themes
  "content:reset": invoke<[ContentId], void>(),                            // back to stock; deletes an added item
  "content:set-active": invoke<[ContentId], void>(),
  "content:validate": invoke<[], ValidationResult>(),
  "content:contract": invoke<[], Contract>(),
  "content:export": invoke<[], { saved: boolean }>(),
  "content:import": invoke<[], { imported: boolean; items: ContentId[] }>(),
  "content:changed": event<ContentItem[]>(),
  "content:baseline": invoke<[], Baseline>(),
  "content:baseline-changed": event(),                                    // ask content:baseline again
} as const;
