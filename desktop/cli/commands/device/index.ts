import type { Command } from "../../command";
import { info } from "./info";
import { install } from "./install";
import { ports } from "./ports";

export const commands: readonly Command[] = [ports, info, install];
