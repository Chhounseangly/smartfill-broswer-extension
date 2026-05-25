/**
 * popup/profileBar.js
 * Manages the profile selector bar above the scan results:
 * the <select> dropdown and the rename / duplicate / delete icon buttons.
 *
 * Depends on: state.js, storage.js, ui.js, utils.js, scanRender.js, scanState.js
 */

"use strict";

/**
 * Re-render the profile bar to reflect the current state.
 * Call this after any change to state.customProfiles or state.activeProfileId.
 */
function refreshProfileBar() {
  const ids         = Object.keys(state.customProfiles);
  const bar         = document.getElementById("profileBar");
  const sel         = document.getElementById("profileSelect");
  const list        = document.getElementById("scanList");
  const hasProfiles = ids.length > 0;
  const hasActive   = Boolean(state.activeProfileId);

  // Shrink the scan list slightly when the bar takes up space
  list.style.height = hasProfiles ? "365px" : "400px";

  bar.classList.toggle("hidden", !hasProfiles);
  if (!hasProfiles) return;

  // Action buttons are only usable when a profile is actively selected
  document.getElementById("btnRenameProfile").disabled    = !hasActive;
  document.getElementById("btnDuplicateProfile").disabled = !hasActive;
  document.getElementById("btnDeleteProfile").disabled    = !hasActive;
  document.getElementById("btnExport").classList.toggle("hidden", !hasActive);

  // Rebuild the <select> option list
  sel.innerHTML = [
    hasActive ? "" : '<option value="">— select profile —</option>',
    ...ids.map((id) =>
      `<option value="${id}" ${id === state.activeProfileId ? "selected" : ""}>${escHtml(state.customProfiles[id].name)}</option>`
    ),
  ].join("");
}

/**
 * Switch to a saved profile: update state, persist, re-render bar and scan list.
 * @param {string} id  Profile id to activate.
 */
async function selectProfile(id) {
  state.activeProfileId = id;
  await saveActiveId(id);
  refreshProfileBar();

  const profile = state.customProfiles[id];
  if (!profile) return;

  state.scannedFields = profile.fields.map((f) => ({ ...f }));
  renderScanResults();
  showScanState("results");
}