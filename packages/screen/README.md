# screen

Draws the firmware's screens on a 2D canvas from theme and pet data, with the
same layout arithmetic as `lib/ui`, `lib/sprite` and `lib/pet`, and formats the
timer texts as `lib/timer/src/TimerText.h` does (`timerText.ts`). Used by the
website (`web/`) and the desktop app (`desktop/`).

- Import it by relative path, from `src/index.ts`. There is no publish or build
  step; each consumer's bundler compiles the TypeScript.
- It has no dependencies, so it reads no files and parses no YAML. Each consumer
  parses its own YAML and passes the objects to `parseTheme`, `parseScreen`,
  `parseFont` and `parsePet`.
- It holds no list of screens, slots or sample texts. The caller supplies slot
  text and button hints.
- Its tests live in `web/tests/` and run with `npm test` in `web/`.
