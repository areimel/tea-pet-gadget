# The editors' logic (page and command line)

`text` is the YAML file's text; edits return new text and throw `YamlEditError`. `value` is parsed data
(`parsedValue(text)`). Indexes start at 0. Nothing here validates limits: the build's checker does.

## Any field (`values.ts`, `slug.ts`, `notice.ts`)
- `parsedValue(text): unknown` parse; `valueIn(value, path: KeyPath): unknown` read (paths: `["teas",0,"name"]`)
- `writeValue(text, path, v, optional?)` set or add a scalar; optional + `""` removes the key
- `typedNumber(s): number|string` typed text as stored; `switchValue(on, optional?)` what on/off writes
- `inputText(v): string` a value as text; `slugFrom(name): string` folder name, `""` if unusable
- `SAVE_NOTICE {title, body, confirmLabel}` Sprout Lands non-commercial notice to show before an export

## Teas (`teas.ts`, teas.yaml)
- `readTeas(value): Tea[]|null` list; `teaTitle(tea)`, `teaSummary(tea)`, `formatSeconds(v)` display texts
- `addTea(text)`, `duplicateTea(text, i)`, `removeTea(text, i)`, `moveTea(text, from, to)`
- `addSteep(text, tea)` (copies the last time), `removeSteep(text, tea, steep)`; `freeName(teas, base): string`
- Set: `writeValue(text, ["teas",i,"name"|"temp_c"], v)`, `["teas",i,"steeps",j]` for one steep

## Pets (`pets.ts`, `petsEdits.ts`, pet.yaml)
- `readAnimations(value): Animation[]`, `readReaction(value, state): {animation, motion}`
- `readImages(value): {sheet, background}` file names; `playable(animation)` frames/fps/loop or null
- `addAnimation(text, name)`, `renameAnimation(text, from, to)`, `deleteAnimation(text, name)`
- `appendFrame(text, name, frame)`, `removeFrame(text, name, i)`, `moveFrame(text, name, from, to)`
- `setReactionAnimation(text, state, animation, order?)` `""` removes; `order` = contract `petStates`
- `setReactionMotion(text, state, motion)` `""`/`"none"` removes the key
- Set: `["name"]`, `["sprite","frame",0|1]`, `["sprite","scale"]`, `["animations",name,"fps"|"loop"]` (loop optional)

## Themes (`themes.ts`, `elements.ts`, `elementFields.ts`, theme.yaml)
- `screenIds`, `colourNames`, `styleNames(value): string[]`; `keysAt(value, path)`; `spriteFiles(value)`
- `showsPet(value, screen)`, `screensWithPet(value, order?)`; `LAYOUT_GROUPS` the editable numbers of `layout`
- `elementsOf(value, screen): unknown[]`, `describeElement(el): {type,title,detail}`, `screenName(id)`
- `fieldsFor(contract, el): {position, fields, readOnly}` what may be changed
- `elementPath(screen, i)`, `atPath(screen, i)`; `backgroundOptions(value)` allowed screen backgrounds
- `moveElement(text, screen, i, [x,y])`, `nudgeElement(text, screen, i, [dx,dy])`
- `problemsUnder(validation, contentId, path): string[]`; `asMap`, `pointOf`, `shown` helpers
- Set: `[...elementPath,"text"|"style"|"align"|"chars"|"scale"]` (align optional), `["colors",name]`,
  `["styles",name,"color"|"outline"|"scale"]` (outline, scale optional), `["layout",...]`,
  `["screens",screen,"background"]`
