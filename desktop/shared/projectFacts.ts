/**
 * Facts about the firmware project this app belongs to, read from ../firmware/config.yaml and ../firmware/boards/boards.yaml at
 * build time (scripts/lib/projectConfig.mjs) and compiled into both sides as `__PROJECT__`.
 */
export interface ProjectFacts {
  website: string;                                        // project.website
  updatesUrl: string;                                     // updates.url: where the stock firmware is published
  board: { id: string; label: string; chip: string };     // the stopwatch row of boards.yaml
}
