// One write at a time, and `flush` for whoever needs the latest text on disk first. Pure.

export interface SaverIo {
  /** True while there is something the file does not hold. */
  dirty(): boolean;
  /** Writes what is on screen now. False when it was refused or failed. */
  write(): Promise<boolean>;
}

export interface Saver {
  busy(): boolean;
  /** Starts a write, or answers with the one under way. */
  save(): Promise<boolean>;
  /** True once the latest text is on disk; false as soon as a write fails. */
  flush(): Promise<boolean>;
}

export function createSaver(io: SaverIo): Saver {
  let running: Promise<boolean> | null = null;
  const save = (): Promise<boolean> => (running ??= io.write().finally(() => { running = null; }));
  return {
    busy: () => running !== null,
    save,
    async flush() {
      // Again after a write when the text moved on while it was under way.
      while (running || io.dirty()) {
        if (!(await save())) return false;
      }
      return true;
    },
  };
}
