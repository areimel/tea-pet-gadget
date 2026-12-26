// The content commands: teas, title cards, pets and themes as files, as the app's editors see them.
import type { Command } from "../../command";
import { list, show, write } from "./documents";
import { imageGet, imageList, imageSet } from "./images";
import { contract, duplicate, reset, use, validate } from "./manage";
import { get, set } from "./values";

export const commands: readonly Command[] = [
  list, show, write, get, set, reset, duplicate, use, validate, contract, imageList, imageGet, imageSet,
];
