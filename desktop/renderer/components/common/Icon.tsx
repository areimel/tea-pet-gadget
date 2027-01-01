/**
 * The icon set: filled pixel art on a 12x12 grid, made of 1-unit rects, one `d` string each. Drawn for this app,
 * no icon library.
 */
const PATHS = {
  // Apps
  usb: "M3 0h1v3h-1zM8 0h1v3h-1zM1 3h10v3h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v3h-2z",
  cup: "M3 0h1v1h-1zM6 0h1v1h-1zM2 1h1v1h-1zM5 1h1v1h-1zM3 2h1v1h-1zM6 2h1v1h-1zM0 4h9v1h-9zM0 5h1v4h-1zM8 5h3v1h-3zM8 6h1v2h-1zM10 6h1v2h-1zM8 8h3v1h-3zM1 9h1v1h-1zM7 9h1v1h-1zM2 10h5v1h-5zM0 11h9v1h-9z",
  paw: "M3 0h2v3h-2zM7 0h2v3h-2zM0 3h2v3h-2zM10 3h2v3h-2zM4 5h4v1h-4zM3 6h6v1h-6zM2 7h8v3h-8zM3 10h2v1h-2zM7 10h2v1h-2z",
  palette: "M3 0h6v1h-6zM2 1h1v1h-1zM9 1h1v1h-1zM1 2h1v1h-1zM4 2h2v2h-2zM7 2h1v1h-1zM10 2h1v1h-1zM0 3h1v6h-1zM8 3h1v1h-1zM11 3h1v3h-1zM2 4h2v2h-2zM8 4h2v1h-2zM8 6h4v1h-4zM2 7h2v2h-2zM7 7h1v2h-1zM1 9h1v1h-1zM8 9h2v1h-2zM2 10h1v1h-1zM9 10h1v1h-1zM3 11h6v1h-6z",
  hammer: "M3 0h5v1h-5zM2 1h7v1h-7zM1 2h8v1h-8zM0 3h2v1h-2zM3 3h5v1h-5zM4 4h2v1h-2zM5 5h2v1h-2zM6 6h2v1h-2zM7 7h2v1h-2zM8 8h2v1h-2zM9 9h2v1h-2zM10 10h2v1h-2z",
  styleguide: "M1 1h4v4h-4zM7 1h4v4h-4zM1 7h4v4h-4zM8 7h2v1h1v2h-1v1h-2v-1h-1v-2h1z",

  // Shell
  home: "M5 0h2v1h-2zM4 1h4v1h-4zM3 2h2v1h-2zM7 2h2v1h-2zM2 3h2v1h-2zM8 3h2v1h-2zM1 4h2v1h-2zM9 4h2v1h-2zM0 5h2v1h-2zM10 5h2v1h-2zM1 6h1v4h-1zM10 6h1v4h-1zM5 7h2v3h-2zM1 10h10v1h-10z",
  settings: "M4 0h4v2h-4zM1 1h1v1h-1zM10 1h1v1h-1zM1 2h10v1h-10zM2 3h2v1h-2zM8 3h2v1h-2zM0 4h4v4h-4zM8 4h4v4h-4zM2 8h2v1h-2zM8 8h2v1h-2zM1 9h10v1h-10zM1 10h1v1h-1zM4 10h4v2h-4zM10 10h1v1h-1z",
  search: "M3 0h4v1h-4zM2 1h1v1h-1zM7 1h1v1h-1zM1 2h1v4h-1zM8 2h1v4h-1zM2 6h1v1h-1zM7 6h1v1h-1zM3 7h5v1h-5zM7 8h2v1h-2zM8 9h2v1h-2zM9 10h2v1h-2z",
  sidebar: "M0 1h12v1h-12zM0 2h1v7h-1zM4 2h1v7h-1zM11 2h1v7h-1zM0 9h12v1h-12z",
  help: "M3 0h6v1h-6zM2 1h2v2h-2zM8 1h2v3h-2zM7 4h2v1h-2zM6 5h2v1h-2zM5 6h2v2h-2zM5 9h2v2h-2z",
  close: "M2 2h1v1h-1zM9 2h1v1h-1zM3 3h1v1h-1zM8 3h1v1h-1zM4 4h1v1h-1zM7 4h1v1h-1zM5 5h2v2h-2zM4 7h1v1h-1zM7 7h1v1h-1zM3 8h1v1h-1zM8 8h1v1h-1zM2 9h1v1h-1zM9 9h1v1h-1z",

  // Actions
  plus: "M5 1h2v10h-2zM1 5h4v2h-4zM7 5h4v2h-4z",
  minus: "M1 5h10v2h-10z",
  undo: "M3 1h1v1h-1zM2 2h2v1h-2zM1 3h8v1h-8zM0 4h10v1h-10zM1 5h8v1h-8zM10 5h1v1h-1zM2 6h2v1h-2zM9 6h2v3h-2zM3 7h1v1h-1zM8 9h2v1h-2zM3 10h6v1h-6z",
  trash: "M4 0h4v1h-4zM1 1h10v2h-10zM2 4h1v7h-1zM9 4h1v7h-1zM4 4h1v6h-1zM7 4h1v6h-1zM3 11h6v1h-6z",
  pin: "M3 0h6v1h-6zM4 1h4v4h-4zM3 5h6v1h-6zM2 6h8v1h-8zM5 7h2v3h-2zM5 10h1v2h-1z",
  check: "M10 2h2v2h-2zM8 4h2v2h-2zM6 6h2v2h-2zM0 5h2v2h-2zM2 7h2v2h-2zM4 8h2v2h-2z",
  copy: "M0 0h8v1h-8zM0 1h1v7h-1zM1 7h2v1h-2zM3 3h9v1h-9zM3 4h1v8h-1zM11 4h1v8h-1zM4 11h7v1h-7z",
  save: "M0 0h10v1h-10zM10 1h1v1h-1zM11 2h1v10h-1zM0 1h1v11h-1zM1 11h10v1h-10zM3 1h5v3h-5zM3 7h6v1h-6zM3 8h1v3h-1zM8 8h1v3h-1z",
  folder: "M0 1h5v1h-5zM0 2h1v9h-1zM5 2h1v1h-1zM6 3h6v1h-6zM11 4h1v7h-1zM1 11h11v1h-11zM0 11h1v1h-1z",
  refresh: "M4 0h4v1h-4zM2 1h2v1h-2zM8 1h1v1h-1zM10 0h1v4h-1zM9 2h1v2h-1zM7 3h2v1h-2zM1 2h1v2h-1zM0 4h1v4h-1zM11 6h1v2h-1zM10 8h1v2h-1zM8 10h2v1h-2zM4 11h4v1h-4zM2 10h2v1h-2zM1 8h1v2h-1z",
  external: "M6 0h6v2h-6zM10 2h2v4h-2zM8 2h2v2h-2zM7 4h2v1h-2zM6 5h2v1h-2zM5 6h2v1h-2zM0 2h4v1h-4zM0 3h1v8h-1zM1 11h8v1h-8zM0 11h1v1h-1zM9 8h1v4h-1z",
  chevronLeft: "M7 1h2v2h-2zM5 3h2v2h-2zM3 5h2v2h-2zM5 7h2v2h-2zM7 9h2v2h-2z",
  chevronRight: "M3 1h2v2h-2zM5 3h2v2h-2zM7 5h2v2h-2zM5 7h2v2h-2zM3 9h2v2h-2z",
  chevronUp: "M1 7h2v2h-2zM3 5h2v2h-2zM5 3h2v2h-2zM7 5h2v2h-2zM9 7h2v2h-2z",
  chevronDown: "M1 3h2v2h-2zM3 5h2v2h-2zM5 7h2v2h-2zM7 5h2v2h-2zM9 3h2v2h-2z",
  warning: "M5 0h2v2h-2zM4 2h1v2h-1zM7 2h1v2h-1zM3 4h1v2h-1zM8 4h1v2h-1zM2 6h1v2h-1zM9 6h1v2h-1zM1 8h1v2h-1zM10 8h1v2h-1zM0 10h12v2h-12zM5 4h2v4h-2zM5 9h2v1h-2z",
  info: "M3 0h6v1h-6zM1 1h2v1h-2zM9 1h2v1h-2zM1 2h1v1h-1zM10 2h1v1h-1zM0 3h1v6h-1zM11 3h1v6h-1zM1 9h1v1h-1zM10 9h1v1h-1zM1 10h2v1h-2zM9 10h2v1h-2zM3 11h6v1h-6zM5 2h2v2h-2zM5 5h2v4h-2z",

  // Window frame and menus
  more: "M1 5h2v2h-2zM5 5h2v2h-2zM9 5h2v2h-2z",
  minimize: "M2 9h8v1h-8z",
  maximize: "M2 2h8v1h-8zM2 3h1v6h-1zM9 3h1v6h-1zM2 9h8v1h-8z",
  restore: "M4 1h7v1h-7zM10 2h1v6h-1zM9 7h1v1h-1zM4 2h1v2h-1zM1 4h7v1h-7zM1 5h1v6h-1zM7 5h1v6h-1zM2 10h5v1h-5z",
} as const;

export type IconName = keyof typeof PATHS;

export const ICON_NAMES = Object.keys(PATHS) as IconName[];

/** `size` snaps to a whole number of screen pixels per grid square: 12, 24 or 36. */
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const px = Math.min(36, Math.max(12, Math.round(size / 12) * 12));
  return (
    <svg className="px-icon" width={px} height={px} viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
