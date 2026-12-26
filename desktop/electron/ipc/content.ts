import { isContentFileName, isContentId, isContentSlug } from "../../shared/ipc/content";
import { handle } from "./handle";
import { notBuilt } from "./notBuilt";
import { v } from "./validate";

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_TEXT = 1_000_000;
const MAX_IMAGES = 32;
const id = v.is(isContentId, "a content id");
const slug = v.is(isContentSlug, "a pet or theme folder name");
const fileName = v.is(isContentFileName, "a document or image name");
const image = v.object({ name: fileName, data: v.bytes(MAX_BYTES) });

export function register(): void {
  handle("content:list", v.none, notBuilt("content:list"));
  handle("content:read", v.args(id), notBuilt("content:read"));
  handle("content:read-other", v.args(id, fileName), notBuilt("content:read-other"));
  handle("content:read-image", v.args(id, fileName), notBuilt("content:read-image"));
  handle("content:write", v.args(id, v.string({ max: MAX_TEXT }), v.string({ max: 200 }), v.array(image, MAX_IMAGES)), notBuilt("content:write"));
  handle("content:pick-png", v.none, notBuilt("content:pick-png"));
  handle("content:duplicate", v.args(id, slug), notBuilt("content:duplicate"));
  handle("content:reset", v.args(id), notBuilt("content:reset"));
  handle("content:set-active", v.args(id), notBuilt("content:set-active"));
  handle("content:validate", v.none, notBuilt("content:validate"));
  handle("content:contract", v.none, notBuilt("content:contract"));
  handle("content:export", v.none, notBuilt("content:export"));
  handle("content:import", v.none, notBuilt("content:import"));
}
