/**
 * popup/modals.js
 * All four profile action modals: Save, Rename, Duplicate, Delete.
 *
 * Depends on: state.js, storage.js, ui.js, utils.js, profileBar.js, scanState.js
 */

"use strict";

// ── Generic modal factory ─────────────────────────────────────────────────────

/**
 * Create and show a modal with a name text input and an optional shortcut selector.
 * The modal removes itself when cancelled or confirmed.
 *
 * @param {object}   opts
 * @param {string}   opts.title
 * @param {string}   [opts.inputValue=""]        Pre-fill the name input.
 * @param {string}   [opts.confirmText="OK"]     Label for the confirm button.
 * @param {string}   [opts.shortcutValue=""]     Pre-select shortcut dropdown.
 * @param {boolean}  [opts.includeShortcut=true] Whether to show the shortcut selector.
 * @param {Function} opts.onConfirm              (name, shortcut, close) => void
 */
function openModal({
  title,
  inputValue      = "",
  confirmText     = "OK",
  shortcutValue   = "",
  includeShortcut = true,
  onConfirm,
}) {
  const shortcutHtml = includeShortcut ? `
    <div style="display:flex; flex-direction:column; gap:6px; margin:8px 0 12px 0;">
      <label style="font-size:12px;">Shortcut Key</label>
      <select id="modalShortcut" style="width:100%;">
        <option value="">No shortcut</option>
        <option value="1">Ctrl+Shift+1</option>
        <option value="2">Ctrl+Shift+2</option>
        <option value="3">Ctrl+Shift+3</option>
      </select>
    </div>` : "";

  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.innerHTML = `
    <div class="modal">
      <h3>${escHtml(title)}</h3>
      <div style="display:flex; flex-direction:column; gap:6px; margin-top:8px;">
        <label style="font-size:12px;">Name</label>
        <input type="text" id="modalInput" value="${escHtml(inputValue)}" maxlength="40" />
      </div>
      ${shortcutHtml}
      <div class="modal-actions">
        <button class="btn-save"   id="modalOk">${escHtml(confirmText)}</button>
        <button class="btn-cancel" id="modalCancel">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const inp      = overlay.querySelector("#modalInput");
  const shortcut = overlay.querySelector("#modalShortcut");
  if (shortcut) shortcut.value = shortcutValue;

  inp.focus();
  inp.select();

  const close = () => overlay.remove();
  overlay.querySelector("#modalCancel").onclick = close;
  overlay.querySelector("#modalOk").onclick     = () =>
    onConfirm(inp.value.trim(), shortcut?.value || null, close);
  inp.addEventListener("keydown", (e) => {
    if (e.key === "Enter") overlay.querySelector("#modalOk").click();
  });
}

// ── Save ──────────────────────────────────────────────────────────────────────

/**
 * Open the "Save Profile" modal for the current unsaved scan.
 * Creates a new profile entry in state and storage.
 */
function showSaveModal() {
  openModal({
    title:       "Save Profile",
    confirmText: "Save",
    onConfirm: async (name, shortcut, close) => {
      if (!name) return toast("Enter a name first", "err");

      const id = genId();
      state.customProfiles[id] = {
        name,
        shortcut,
        fields: state.scannedFields.map((f) => ({ ...f })),
      };

      await saveCustomProfiles(state.customProfiles);
      state.activeProfileId = id;
      await saveActiveId(id);

      refreshProfileBar();
      showScanState("results");
      toast(`Saved${shortcut ? ` (Ctrl+Shift+${shortcut})` : ""}`, "ok");
      close();
    },
  });
}

// ── Rename ────────────────────────────────────────────────────────────────────

/**
 * Open the "Rename Profile" modal for an existing profile.
 * Updates name and shortcut in state and storage.
 * @param {string} id  Profile id.
 */
function showRenameModal(id) {
  const profile = state.customProfiles[id];
  if (!profile) return;

  openModal({
    title:         "Rename Profile",
    inputValue:    profile.name,
    shortcutValue: profile.shortcut ?? "",
    confirmText:   "Save",
    onConfirm: async (name, shortcut, close) => {
      if (!name) return;
      state.customProfiles[id].name     = name;
      state.customProfiles[id].shortcut = shortcut;
      await saveCustomProfiles(state.customProfiles);
      refreshProfileBar();
      toast("Updated ✓", "ok");
      close();
    },
  });
}

// ── Duplicate ─────────────────────────────────────────────────────────────────

/**
 * Open the "Duplicate Profile" modal.
 * Creates a deep copy of the profile under a new name and id.
 * @param {string} id  Source profile id.
 */
function showDuplicateModal(id) {
  const profile = state.customProfiles[id];
  if (!profile) return;

  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.innerHTML = `
    <div class="modal">
      <h3>Duplicate Profile</h3>
      <input type="text" id="dupInput" value="${escHtml(profile.name + " copy")}" maxlength="40" />
      <div class="modal-actions">
        <button class="btn-save"   id="dupOk">Save</button>
        <button class="btn-cancel" id="dupCancel">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const inp = overlay.querySelector("#dupInput");
  inp.focus();
  inp.select();

  overlay.querySelector("#dupCancel").onclick = () => overlay.remove();
  overlay.querySelector("#dupOk").onclick = async () => {
    const name = inp.value.trim();
    if (!name) return;

    const newId = genId();
    state.customProfiles[newId] = {
      name,
      fields: profile.fields.map((f) => ({ ...f })), // deep copy — edits won't cross-pollute
    };

    await saveCustomProfiles(state.customProfiles);
    overlay.remove();
    await selectProfile(newId);
    refreshProfileBar();
    toast(`Duplicated as "${name}"`, "ok");
  };
}

// ── Delete ────────────────────────────────────────────────────────────────────

/**
 * Open the "Delete Profile" confirmation modal.
 * Removes the profile from state and storage, then loads the next profile or resets.
 * @param {string} id  Profile id to delete.
 */
function showDeleteModal(id) {
  const profile = state.customProfiles[id];
  if (!profile) return;

  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.innerHTML = `
    <div class="modal">
      <h3>Delete Profile</h3>
      <p style="font-size:12px; color:var(--text-muted); margin:8px 0 12px;">
        Delete "<strong>${escHtml(profile.name)}</strong>"? This cannot be undone.
      </p>
      <div class="modal-actions">
        <button class="btn-delete" id="deleteOk">Delete</button>
        <button class="btn-cancel" id="deleteCancel">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  overlay.querySelector("#deleteCancel").onclick = () => overlay.remove();
  overlay.querySelector("#deleteOk").onclick = async () => {
    delete state.customProfiles[id];
    await saveCustomProfiles(state.customProfiles);

    state.activeProfileId = null;
    await saveActiveId(null);
    state.scannedFields = [];

    refreshProfileBar();

    const remaining = Object.keys(state.customProfiles);
    if (remaining.length > 0) {
      await selectProfile(remaining[0]);
    } else {
      showScanState("empty");
    }

    overlay.remove();
    toast("Profile deleted", "ok");
  };
}