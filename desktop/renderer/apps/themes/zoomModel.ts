/** The preview's starting zoom, from the room the stage has. Pure. */

/** The gadget's rim around the screen, both sides. */
const FRAME = 6;

/** 2x where it fits, else 1x (also before the stage has been measured). Bigger zooms are only ever picked. */
export const fitZoom = (stageWidth: number, canvasSize: number): number => (stageWidth >= canvasSize * 2 + FRAME ? 2 : 1);
