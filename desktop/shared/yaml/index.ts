/** Comment-preserving YAML edits: every function is `text => text` and splices only what changed. */
export { type ParseResult, getIn, parse } from "./document";
export { type YamlEditCode, YamlEditError } from "./errors";
export { type KeyPath, formatKeyPath, parseKeyPath } from "./keypath";
export { type InsertKeyOptions, insertKey, removeKey, renameKey } from "./map";
export { insertItem, moveItem, removeItem } from "./seq";
export { setIn } from "./set";
