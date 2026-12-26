/**
 * The icon set: one line weight, square caps, 24x24 grid with a 3 px margin, one `d` string each.
 * Drawn for this template, no icon library. A dot is a zero-length segment ("h.01").
 */
const PATHS = {
  // Apps
  usb: "M9 3h6v5H9z M7 8h10v7l-3 3h-4l-3-3z M12 18v3 M11 5.5h.01 M13 5.5h.01",
  cup: "M5 10h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z M16 11h2a2.5 2.5 0 0 1 0 5h-2 M8 3v4 M12 3v4",
  paw: "M12 12c3 0 5.5 3.5 5.5 6s-2 3-3 2.5l-2.5-.5-2.5.5c-1 .5-3 0-3-2.5s2.5-6 5.5-6z M5 10v2 M9 5v3 M15 5v3 M19 10v2",
  palette: "M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2.5s0-2.5 1.5-2.5h3c2 0 3-1 3-3 0-5.5-4-10-9-10z M7.5 11h.01 M10 7.5h.01 M15 7.5h.01",
  hammer: "M3.5 20.5l9-9 M9 7l4-4 8 8-4 4z",
  styleguide: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M16.5 13v7 M13 16.5h7",

  // Shell
  home: "M3 11l9-8 9 8 M5 9.5V21h5v-6h4v6h5V9.5",
  settings: "M4 6h9 M17 6h3 M13 4h4v4h-4z M4 12h3 M11 12h9 M7 10h4v4H7z M4 18h11 M19 18h1 M15 16h4v4h-4z",
  search: "M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15z M16 16l5 5",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2.5v3 M12 18.5v3 M2.5 12h3 M18.5 12h3 M5.3 5.3l2.1 2.1 M16.6 16.6l2.1 2.1 M5.3 18.7l2.1-2.1 M16.6 7.4l2.1-2.1",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z",
  monitor: "M3 4h18v12H3z M8 20h8 M12 16v4",
  close: "M5 5l14 14 M19 5L5 19",

  // Actions
  plus: "M12 4v16 M4 12h16",
  trash: "M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6",
  pin: "M8 3h8 M9 3v6l-3 4h12l-3-4V3 M12 13v8",
  check: "M4 12.5l5 5L20 6.5",
  copy: "M8 8h12v13H8z M16 8V3H4v13h4",
  save: "M4 4h13l3 3v13H4z M8 4v5h8V4 M8 20v-6h8v6",
  folder: "M3 6h7l2 2h9v12H3z",
  refresh: "M3 4v6h6 M21 20v-6h-6 M20.5 9A8.5 8.5 0 0 0 5.6 5.6L3 10 M3.5 15a8.5 8.5 0 0 0 14.9 3.4L21 14",
  external: "M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6",
  chevronLeft: "M15 5l-7 7 7 7",
  chevronRight: "M9 5l7 7-7 7",
  chevronUp: "M5 15l7-7 7 7",
  chevronDown: "M5 9l7 7 7-7",
  warning: "M12 3L2.5 20h19z M12 10v5 M12 17.5h.01",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v6 M12 7.5h.01",

  // Window frame and menus
  more: "M4.5 11h2v2h-2z M11 11h2v2h-2z M17.5 11h2v2h-2z",
  minimize: "M6 12h12",
  maximize: "M6 6h12v12H6z",
  restore: "M6 9h9v9H6z M9 9V6h9v9h-3",
} as const;

export type IconName = keyof typeof PATHS;

export const ICON_NAMES = Object.keys(PATHS) as IconName[];

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
