export const ALLOWED: string[];
export function isAllowed(path: string): boolean;
export function denyReason(path: string): string | null;
export function trackedFiles(): string[];
export function selectFiles(tracked: readonly string[]): string[];
export function bundleSource(out?: string): { files: number; version: string; commit: string };
