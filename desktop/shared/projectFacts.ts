/**
 * Facts about the firmware project this app belongs to, read from ../firmware/config.yaml and ../firmware/boards/boards.yaml at
 * build time (scripts/lib/projectConfig.mjs) and compiled into both sides as `__PROJECT__`.
 */
export interface ProjectFacts {
  website: string;                                        // project.website
  updatesUrl: string;                                     // updates.url: where the stock firmware is published
  board: { id: string; label: string; chip: string };     // the stopwatch row of boards.yaml
  timing: {                                               // what the virtual gadget (shared/gadget) follows
    doubleClickMs: number;                                // gestures.double_click_ms
    longPressMs: number;                                  // gestures.long_press_ms
    alertRepeatMs: number;                                // alert.repeat_s, in ms
    alertPlays: number;                                   // alert.plays
    idleTimeoutMs: number;                                // idle.timeout_s, in ms
    brightness: number;                                   // display.brightness (1-255)
    dimBrightness: number;                                // idle.dim_brightness (1-255)
  };
}
