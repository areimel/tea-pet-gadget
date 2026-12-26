import type { Command } from "../../command";
import { itemCommands } from "../editing";
import { animationCommands } from "./animations";
import { itemsCommands } from "./items";
import { stateCommands } from "./states";

export const commands: readonly Command[] = [...itemsCommands, ...itemCommands("pet"), ...animationCommands, ...stateCommands];
