import type { Command } from "../../command";
import { itemCommands } from "../editing";
import { elementCommands } from "./elements";
import { lookCommands } from "./looks";
import { showCommands } from "./show";

export const commands: readonly Command[] = [...showCommands, ...itemCommands("theme"), ...lookCommands, ...elementCommands];
