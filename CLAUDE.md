# Tea Pet Gadget

Firmware for the M5Stack Stopwatch: a multi-steep tea timer with a virtual
pixel pet. The first pet is Sprout, the Sprout Lands mascot
(`firmware/pets/sprout/`).

The working rules for this repo live in one place, AGENTS.md, imported here so
they are not duplicated:

@AGENTS.md

Release versions: a new release raises the third number (`v0.1.0` to `v0.1.1`).
Raise the second or first number only when the owner says so.

Where to look first:

- `PRD.md`: what is being built and why. Fixed; change it only by a deliberate
  revision.
- `PROJECT_PLAN.md`: the task list. Claim an item before starting it and tick
  it in the same commit as the work.
- `TODO.md`: what has been observed on the device and what is still pending.
- `firmware/docs/rendering.md`: canvas size, safe area and measured frame times.
- `firmware/AGENTS.md`, `web/AGENTS.md`, `desktop/AGENTS.md`: the rules of each area.
