# Update notices and the updater

The app can tell the user that a newer release of the app exists and, on a Linux `.deb` install, download, check and install it. This guide says how it works, how to cut a release, how to try it without one, and how to remove it. The code is `electron/features/update*.ts` (main), `renderer/shell/Update*.tsx` (the page) and `cli/commands/update.ts` (`tea-pet update`).

`updateFlow.ts` is the one updater flow for the app and the command line: asking GitHub, the cached answer, the download with its checksum, and the `pkexec` install. It holds no state and imports no `electron`. `update.ts` keeps the app's state, timer, notification and events, and watches the cache for a check made by the command line. `tea-pet` trusts nothing saved in the user's folder for a download or install: it looks the release up again and checks the file in one process.

## Tag scheme

One repository (`brand.repo` in `packages/brand`) publishes two things:

| Release | Tag | Marked "latest" |
| --- | --- | --- |
| Firmware (`.github/workflows/release.yml`) | `vX.Y.Z` | yes; the firmware's update feed and the website rely on it |
| This app | `desktop-vX.Y.Z` | never |

The app only counts tags made of `desktop-v` (`APP_TAG_PREFIX` in `@tea-pet/brand`) and a plain `x.y.z`. Firmware releases, pre-releases, drafts and any other tag are ignored.

## How it works

Main lists `https://api.github.com/repos/<brand.repo>/releases` when the app starts and then once a day, as long as the setting "Check for updates automatically" (`autoCheckUpdates`, Settings > Behaviour) is on. "Check for updates" in Settings > About and the command `shell.checkUpdates` (Ctrl/Cmd+Shift+U) check at once. It takes the highest app version in the list and compares it with the running one. A list with no app release means "up to date", not an error. Only the first page of 30 releases is read (`RELEASE_PAGE_SIZE`): if 30 newer releases, firmware included, ever pile up on top of the last app release, the app stops seeing it. The answer is kept in `update-cache.json`, so a known update shows at the next start before any request is made.

When the release is newer than the running version, main sends one native notification for it (if notifications are on) and pushes the page an `UpdateState`. The header shows a chip ("0.2.0 available"); the chip, About and the palette all open the same dialog, which shows the release notes as plain text and the steps for this build's method. "Skip this version" saves `skippedVersion` and hides the chip and the notice until a newer release appears.

No update channel takes an argument. The release, its URLs and the downloaded file stay in main; the page sends "download", "install" and "restart" and nothing else.

## The two methods

`installMethod` in `updateModel.ts` picks one for each copy of the app, and the dialog says why when it is not `auto`.

- **auto.** A packaged build on Linux x64, with `/usr/bin/pkexec` and `/usr/bin/apt-get` present, and a release that has both assets. "Download and install" downloads `SHA256SUMS` and the `.deb` (only from this repository's release URLs, following redirects only to GitHub's own hosts), checks the sha256 while the file is written, and only then offers "Install". Install runs `pkexec apt-get install -y <file>`, so the system asks for the password; then "Restart to finish" quits through the close guard and starts the new version.
- **page.** Everything else (Windows, macOS, a dev run, another processor, no `pkexec` or `apt-get`, or a release without the two assets): the dialog's button opens `brand.links.releases` in the browser. That page lists firmware releases too; the app's are the `desktop-v` ones.

## Cut an app release

An installable release has two assets, named exactly:

- `tea-pet-studio_<version>_amd64.deb` (`<packageName>`; what `pnpm dist` writes to `release/`)
- `SHA256SUMS`, one line for the `.deb` in `sha256sum` output

`<version>` is a plain `x.y.z`, the same as `version` in `package.json`.

Pushing a `desktop-vX.Y.Z` tag that matches `version` in `desktop/package.json` runs `.github/workflows/release-desktop.yml`, which tests the app, builds the Linux x64 `.deb`, writes `SHA256SUMS` and publishes both as a release with `--latest=false`; it can also be run by hand for an existing tag that has no release. The release notes are that version's section of `desktop/CHANGELOG.md`, so add it before tagging. The workflow has not yet run.

The manual commands below remain as a fallback. `gh release create` also creates the tag, which would start the workflow, so use one way or the other, never both for one version. From `desktop/`:

```bash
pnpm dist
(cd release && sha256sum tea-pet-studio_X.Y.Z_amd64.deb > SHA256SUMS)
gh release create desktop-vX.Y.Z --latest=false --target main \
  --title "Tea Pet Studio X.Y.Z" --notes "..." \
  release/tea-pet-studio_X.Y.Z_amd64.deb release/SHA256SUMS
```

Keep `--latest=false`. Without it the app release can take the repository's "latest" marker from the firmware release. Mark a release you are not ready to offer as a pre-release; the app never offers it.

The check uses `api.github.com`, which is in `NET_HOSTS` in `electron/features/netCore.ts`.

## Try it without a release

`APP_UPDATE_FEED=<file>` makes main read that JSON file instead of asking GitHub. The file holds one release or a list of them. It is read only when the app is not packaged, and a dev run with it set checks at start even if the automatic check is off. Save this as `feed.json` (the asset URLs must be under `https://github.com/<brand.repo>/releases/download/`, or they are dropped):

```json
{
  "tag_name": "desktop-v9.9.9",
  "body": "Fixes and a new Settings page.\n\n- One\n- Two",
  "published_at": "2026-12-17T10:00:00Z",
  "prerelease": false,
  "draft": false,
  "assets": [
    {
      "name": "tea-pet-studio_9.9.9_amd64.deb",
      "browser_download_url": "https://github.com/areimel/tea-pet-gadget/releases/download/desktop-v9.9.9/tea-pet-studio_9.9.9_amd64.deb",
      "size": 90000000
    },
    {
      "name": "SHA256SUMS",
      "browser_download_url": "https://github.com/areimel/tea-pet-gadget/releases/download/desktop-v9.9.9/SHA256SUMS",
      "size": 120
    }
  ]
}
```

Then:

```bash
APP_UPDATE_FEED="$PWD/feed.json" pnpm dev
```

An unpackaged run is never `auto`, so this shows the chip, the notes and the `page` dialog. The chip also shows in a capture: `APP_UPDATE_FEED="$PWD/feed.json" node scripts/capture.mjs --out shot.png --seed --delay 4000`. Download and install need a packaged build and a real release.

## Remove it

Delete, then run `pnpm typecheck && pnpm test`:

1. Files: `electron/features/update.ts`, `updateFlow.ts`, `updateModel.ts`, `updateDownload.ts`, `updateDownloadCore.ts`; `electron/ipc/update.ts`; `shared/ipc/update.ts`; `renderer/hooks/useUpdate.ts`; `renderer/shell/UpdateBadge.tsx`, `UpdateDialog.tsx`, `updateViewModel.ts`; `renderer/settings/aboutModel.ts`, `tests/settings/aboutModel.test.ts`; `tests/main/updateModel.test.ts`, `tests/main/updateDownload.test.ts`, `tests/updateViewModel.test.ts`. For the command line: `cli/commands/update.ts`, `tests/cli/update.test.ts`, the `update` group in `cli/registry.ts` and the `removeCache` call in `cli/commands/overview.ts` (`data reset`), then `pnpm docs:cli`.
2. `shared/ipc/index.ts`: the `updateIpc` import, the `update` entry in `IPC_PARTS` and the `...updateIpc` spread. `electron/ipc/index.ts`: the `update` import and its place in the list.
3. `electron/main.ts`: the import of `initUpdates`, `relaunchIfRequested`, `shutdownUpdates`; the `initUpdates()` call; and in `shutdown()` the `shutdownUpdates()` and `relaunchIfRequested()` lines. `electron/ipc/data.ts`: the `clearUpdateCache` import and call.
4. `renderer/shell/AppShell.tsx`: `useUpdate`, `updateOpen`, `openUpdate`, `checkUpdates`, the `UpdateDialog` line, `!updateOpen` in `commandsEnabled`, and the `update` and `onUpdate` props. `Header.tsx`: the two props and `<UpdateBadge />`. `ShellContext.tsx`: `openUpdate` in `ShellApi`. `useShellCommands.ts`: `checkUpdates` (option, handler, dependency).
5. `renderer/settings/AboutSection.tsx`: the "Updates" `Field`, the progress bar and their imports and hooks. `BehaviourSection.tsx`: the "Check for updates automatically" field.
6. `shared/commands.ts`: the `shell.checkUpdates` command.
7. `shared/settings.ts`: `autoCheckUpdates`, `skippedVersion`, the `VERSION` pattern, their defaults and their lines in `healSettingsPatch`; update the settings tests that list the keys (`tests/store/settings.test.ts`).
8. `packages/brand/src/index.ts`: `repo` and `links.releases`, and the matching test in `tests/brand.test.ts`. If nothing else uses `api.github.com`, take it out of `NET_HOSTS` (`electron/features/netCore.ts`) and fix any test that lists the hosts.
9. Docs: the update lines in `README.md` and `AGENTS.md`, this guide, and the changelog line.

An existing `update-cache.json` in a user's data folder is left behind, harmless.

## Not covered

- Never run by a person or a machine for this app (`tea-pet update` included): a check against the live repository, the download of a real release, the `pkexec` password prompt and the `apt-get install`, the restart into the new version, the native notification, and the dialog on a real screen. The logic has unit tests (`tests/main/updateModel.test.ts`, `tests/main/updateDownload.test.ts`, `tests/updateViewModel.test.ts`).
- The release workflow has not yet run, and builds only the Linux x64 `.deb`.
- Windows and macOS only open the releases page. There is no `electron-updater`, no signing and no delta update.
- The only integrity check is the sha256 from the `SHA256SUMS` of the same release. It catches a damaged or swapped download, not a release published by someone who controls the repository.
- Debian and Ubuntu family only: other Linux systems get the releases page.

## Before you ship a real app

Two limits come from keeping this small, and both matter once other people install your app:

- The checksum is not a signature. `SHA256SUMS` comes from the same release as the `.deb`, so it catches a damaged or swapped download, not a release that someone with access to your GitHub account replaced. To close that, sign `SHA256SUMS` (minisign or GPG) with a key you keep offline, build the public key into the app, and check the signature in `runDownload` before the expected hash is taken from the file.
- The verified file waits in a folder the user owns until they click Install. `install()` hashes it again right before `pkexec` runs, which leaves only a very short window, but another program running as the same user could still swap the file in that moment and have it installed as root. To close that, have the privileged step make its own root-owned copy and check the hash there (a small helper run through `pkexec` in place of `apt-get` directly).
