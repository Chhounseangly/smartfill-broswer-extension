/**
 * popup/scanState.js
 * Controls which of the four scan-area states is visible in the Custom tab.
 *
 * States:
 *   "empty"    → initial prompt with Scan button
 *   "loading"  → spinner while content script runs
 *   "none"     → scan completed but found no unknown fields
 *   "results"  → field list with values
 *
 * Depends on: state.js
 */

"use strict";

/** Maps each state name to its corresponding element id. */
const SCAN_STATE_IDS = {
  empty:   "scanEmpty",
  loading: "scanLoading",
  none:    "scanNone",
  results: "scanResults",
};

/**
 * Show one scan-area state and hide the rest.
 * Also toggles the "Save as profile" button visibility.
 *
 * @param {"empty"|"loading"|"none"|"results"} activeState
 */
function showScanState(activeState) {
  Object.entries(SCAN_STATE_IDS).forEach(([key, elId]) => {
    document.getElementById(elId).classList.toggle("hidden", key !== activeState);
  });

  // "Save" button only appears for a fresh unsaved scan
  const saveBtn    = document.getElementById("btnSaveProfile");
  const isSaveable = activeState === "results" && !state.activeProfileId;
  saveBtn?.classList.toggle("hidden", !isSaveable);
}
