import { event, invoke } from "./define";

export type ToolchainLevel = "none" | "basic" | "full";   // basic: Python + PyYAML + Pillow (validation); full: + PlatformIO
export type ToolchainStep = "python" | "packages" | "platformio" | "firmware-tools";
export interface ToolchainState {
  level: ToolchainLevel;
  phase: "idle" | "installing" | "removing";
  target: "basic" | "full" | null;
  step: ToolchainStep | null;
  progress: { received: number; total: number | null } | null;
  detail: string | null;
  diskBytes: number | null;
  error: string | null;
}

export const toolchainIpc = {
  "toolchain:state": invoke<[], ToolchainState>(),
  "toolchain:install": invoke<["basic" | "full"], void>(),
  "toolchain:cancel": invoke<[], void>(),
  "toolchain:repair": invoke<[], void>(),
  "toolchain:remove": invoke<[], void>(),
  "toolchain:changed": event<ToolchainState>(),
} as const;
