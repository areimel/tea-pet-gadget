import { failViewer, publishViewer } from "./registry";
import type { Device3DViewer, ViewerConfig } from "./types";

const warned = { done: false };

function readConfig(root: HTMLElement): ViewerConfig {
  const d = root.dataset;
  return {
    spec: JSON.parse(d.spec!),
    steeps: JSON.parse(d.teaSteeps!),
    glb: d.glb!,
    view: d.view as ViewerConfig["view"],
    label: d.label!,
  };
}

/**
 * Starts one viewer in `.device3d` root `root`: waits until it is near the
 * viewport, loads the scene module, and on success fades the 2D fallback out.
 * Any failure keeps the fallback and logs one console warning for the page.
 */
async function start(root: HTMLElement, host: HTMLElement): Promise<void> {
  try {
    const { createViewer } = await import("./viewer");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const viewer: Device3DViewer = await createViewer(host, readConfig(root), reduced);
    root.dataset.state = "ready";
    publishViewer(host, viewer);
    addEventListener("pagehide", () => viewer.dispose(), { once: true });
  } catch (error) {
    root.dataset.state = "fallback";
    failViewer(host, error);
    if (!warned.done) {
      warned.done = true;
      console.warn("3D device unavailable, showing the 2D device instead:", error);
    }
  }
}

/** Finds every `.device3d` on the page and starts each when it nears the viewport. */
export function mountDevices(): void {
  const roots = document.querySelectorAll<HTMLElement>("[data-device3d]");
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const root = entry.target as HTMLElement;
        void start(root, root.querySelector<HTMLElement>("[data-device3d-host]")!);
      }
    },
    { rootMargin: "300px" },
  );
  for (const root of roots) observer.observe(root);
}
