# SmartFill – Autofill Manager

A clean, fast autofill extension for **Chrome / Edge** (Manifest V3) that fills login credentials, personal info, and custom CSS-targeted fields on any website.

---

## Features

| Feature | Details |
|---|---|
| **Login autofill** | Username, password, separate email |
| **Personal info autofill** | Name, address, phone, email, company, and more |
| **Custom field autofill** | Target any field by auto-detected CSS selector |
| **Smart field detection** | Matches by `name`, `id`, `placeholder`, `autocomplete`, `aria-label`, `data-field` |
| **Framework compatible** | Fires native input events — React / Vue / Angular pick up changes |
| **Named profiles** | Save, rename, duplicate, and delete custom field profiles |
| **Keyboard shortcuts** | Trigger profiles with `Ctrl+Shift+1/2/3` |
| **CSV import / export** | Share or back up custom profiles as `.csv` files |
| **Local storage only** | Nothing is ever sent to a server |

---

## Installation (Chrome / Edge)

1. Open `chrome://extensions` (or `edge://extensions`)
2. Enable **Developer Mode** (toggle top-right)
3. Click **Load unpacked**
4. Select the `smartfill/` folder (the one containing `manifest.json`)
5. The ⚡ SmartFill icon appears in your toolbar

---

## Usage

### Login / Personal tabs
1. Enter your data and click **Save** to persist
2. On any page with a form, click **⚡ Fill Login** or **⚡ Fill Personal**

### Custom tab
1. Navigate to a page with a form
2. Click **Click Scan Page Fields** — SmartFill detects unfilled fields
3. Enter values for the fields you want to autofill
4. Optionally click **Save** to name the profile and assign a shortcut key
5. Click **⚡ Fill Custom**

### Keyboard shortcuts
Assign `Ctrl+Shift+1/2/3` to a profile when saving or renaming it.
The shortcut triggers autofill without opening the popup.

### CSV import / export
- **Export** — click 📤 Export to download the active profile as a `.csv`
- **Import** — click 📥 Import to load a `.csv` file as a new profile

CSV columns: `type`, `label`, `value`, `selector`, `options`

---

## File Structure

```
smartfill/
├── manifest.json            # Extension manifest (MV3)
├── index.html               # Popup UI — loads all popup/ modules in order
├── popup.css                # Popup styles
├── popup.js                 # Entry point — only DOMContentLoaded wiring
│
├── popup/                   # Popup logic, one responsibility per file
│   ├── constants.js         # Storage keys + PERSONAL_FIELDS list
│   ├── utils.js             # Pure helpers: genId, escHtml, escapeCSV, parseCSVRow
│   ├── storage.js           # chrome.storage wrappers: loadBase/saveBase, etc.
│   ├── ui.js                # toast() and setStatus()
│   ├── state.js             # Shared mutable object: customProfiles, activeProfileId, scannedFields
│   ├── form.js              # readLogin/writeLogin, readPersonal/writePersonal
│   ├── scanState.js         # showScanState() — controls which scan panel is visible
│   ├── scanRender.js        # renderScanResults(), row builders, field value listeners
│   ├── scan.js              # runScan() — sends SCAN_FIELDS to the content script
│   ├── fill.js              # sendFill() — sends AUTOFILL to the content script
│   ├── profileBar.js        # refreshProfileBar(), selectProfile()
│   ├── modals.js            # showSaveModal, showRenameModal, showDuplicateModal, showDeleteModal
│   └── csv.js               # exportProfileToCSV(), handleImportCSV()
│
├── src/
│   ├── background.js        # Service worker — keyboard shortcut → AUTOFILL
│   ├── content.js           # Field detection, applyValue, AUTOFILL handler
│   └── storage.js           # Storage utility (reference module / future imports)
│
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## Module Load Order

Because the popup uses plain `<script>` tags (no bundler), load order matters.
`index.html` loads them in this exact dependency sequence:

```
constants  →  (no deps)
utils      →  (no deps)
storage    →  constants
ui         →  (no deps)
state      →  (no deps)
form       →  constants
scanState  →  state
scanRender →  state, storage, utils, scanState
scan       →  state, storage, ui, profileBar, scanState, scanRender
fill       →  ui
profileBar →  state, storage, ui, utils, scanRender, scanState
modals     →  state, storage, ui, utils, profileBar, scanState
csv        →  state, storage, ui, utils, profileBar
popup      →  everything above  (DOMContentLoaded entry point)
```

---

## Developer Guide

### Adding a new personal field

1. Add the input to `index.html` with id `p-<fieldName>`
2. Add `"fieldName"` to `PERSONAL_FIELDS` in `popup/constants.js`
3. Add a matching entry in `PERSONAL_MAP` in `src/content.js`

```js
// src/content.js — PERSONAL_MAP
{ keys: ["jobtitle", "job_title", "title"], profileKey: "jobTitle" },
```

### Adding a new keyboard shortcut slot

1. Add the command to `manifest.json`:
```json
"slot_4": {
  "suggested_key": { "default": "Ctrl+Shift+4" },
  "description": "Fill Slot 4"
}
```
2. Add `<option value="4">Ctrl+Shift+4</option>` to the shortcut `<select>` in `popup/modals.js`

### Adding a new message type

1. Add a handler block in `src/content.js` → `chrome.runtime.onMessage.addListener`
2. Send the message from the relevant popup module via `chrome.tabs.sendMessage`

### Adding a new popup module

1. Create `popup/myModule.js` with `"use strict";` at the top
2. Add its `<script>` tag to `index.html` after all its dependencies
3. Update the load-order diagram in this README

---

## Security Notes

- All data is stored **locally** via `chrome.storage.local`
- Nothing is sent to any remote server
- Passwords are stored in plain text — for production, consider AES-GCM encryption with a master password

---

## Changelog

### v1.1.0
- **Broke `popup.js` into 13 focused modules** inside `popup/`:
  `constants`, `utils`, `storage`, `ui`, `state`, `form`, `scanState`, `scanRender`, `scan`, `fill`, `profileBar`, `modals`, `csv`
- `popup.js` is now the thin entry-point — only `DOMContentLoaded` event wiring
- Extracted `buildScanRow`, `buildSelectInput`, `buildTextInput`, `attachScanListeners`, `updateFieldValue`, `clearFieldOnPage` from the original monolithic `renderScanResults`
- Introduced `state.js` as the single source of truth for `customProfiles`, `activeProfileId`, `scannedFields`
- `showScanState` uses a lookup object instead of string construction
- `btnSaveProfile` visibility controlled via `.hidden` class (consistent with the rest of the codebase)
- JSDoc on every public function
- `"use strict"` in every JS file
- Updated `index.html` with load-order comments and all 14 `<script>` tags
- Updated README with module map and developer guide

### v1.0.0
- Initial release
