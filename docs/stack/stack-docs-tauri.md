# Tauri 2.0 Reference Docs (Pulled via Context7 `/websites/tauri_app`)

## Store Plugin (`@tauri-apps/plugin-store`)
Add `"store:default"` in `src-tauri/capabilities/default.json`:
```json
{
  "permissions": [
    "core:default",
    "store:default"
  ]
}
```
CLI install:
```bash
npm run tauri add store
```

## Windows & Android CLI (`tauri android init` / `tauri android build`)
Initialize Android target (Milestone 2):
```bash
npm run tauri android init
npm run tauri icon /path/to/your/icon.png
npm run tauri android build -- --apk
```
Options for `tauri android build`:
- `-t, --target <TARGETS>`: `aarch64`, `armv7`, `i686`, `x86_64`
- `--split-per-abi`: split APKs per ABI
- `--apk` / `--aab`: build APKs or AABs
- `-d, --debug`: debug build

## Windows Build
```bash
npm run tauri build -- --target x86_64-pc-windows-msvc
```
