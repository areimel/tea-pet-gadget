# Tea Pet Studio screenshots

One 1280x800 picture of each section of the desktop app (`desktop/`), for the website: `device`, `teas`,
`pets`, `themes`, `build`. Light mode, no device plugged in, the project's own content. Redo them when the
app's look changes.

## Capture

Needs Node 24, the `desktop/` dependencies, Xephyr (or Xvfb, with `APP_CAPTURE_XVFB=1`) and internet for the
one "Set up checking" download (about 130 MB in the throwaway profile). Run from `desktop/`:

```sh
pnpm exec vite build --configLoader runner && pnpm build:electron

B=$(mktemp -d)   # throwaway profile and raw pictures
mkdir -p $B/profile $B/shots
printf '{"version":1,"values":{"mode":"light"}}\n' > $B/profile/settings.json
run() { node scripts/capture.mjs --profile $B/profile --link tea-pet-studio://open/$1 --size 1280x800 \
  --out $B/shots/$1.png "${@:2}"; }

W='const s=ms=>new Promise(r=>setTimeout(r,ms));const button=t=>[...document.querySelectorAll("button,[role=tab],[role=radio]")].find(x=>x.textContent.trim()===t);const scroll=y=>{for(const e of document.querySelectorAll("*"))if(e.querySelector("canvas")&&e.scrollHeight>e.clientHeight+5&&/auto|scroll/.test(getComputedStyle(e).overflowY))e.scrollTop=y};'
```

Build comes first: it also sets up checking, so the editors say "No problems found" and not "Checking needs
the build tools".

```sh
run build --delay 3000 --eval "(async()=>{$W await s(1000);button('Set up checking')?.click();await s(2000);for(let i=0;i<100;i++){if(!/being set up|Setting up checking/.test(document.body.innerText))break;await s(1000)}await s(1500);return 1})()"

run device

run teas --delay 6000 --eval "(async()=>{$W scroll(17);await s(800);return 1})()"

run pets --delay 6000 --eval "(async()=>{$W button('Reactions and preview').click();await s(1500);scroll(56);document.activeElement.blur();const c=document.createElement('style');c.textContent='*{pointer-events:none!important}';document.head.append(c);await s(800);return 1})()"

run themes --delay 6000 --eval "(async()=>{$W [...document.querySelectorAll('label')].find(x=>x.textContent.includes('Longest button words')).click();await s(800);document.activeElement.blur();await s(1000);return 1})()"

node scripts/capture.mjs --stop
```

The pet previews are animated, so a frame can catch a blink; look at each picture and retake if so.

## Optimise

Lossless recompression with Pillow (256-colour quantising was tried and dropped: the files are small enough
without it). From `desktop/`:

```sh
../.venv/bin/python - $B/shots <<'PY'
import sys
from PIL import Image
for n in ["device", "teas", "pets", "themes", "build"]:
    Image.open(f"{sys.argv[1]}/{n}.png").convert("RGB").save(f"../web/public/studio/{n}.png", optimize=True)
PY
```
