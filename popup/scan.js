/**
 * popup/scan.js
 * Sends a SCAN_FIELDS message to the active tab's content script and
 * processes the response into state.scannedFields.
 *
 * Depends on: state.js, storage.js, ui.js, profileBar.js, scanState.js, scanRender.js
 */

"use strict";

/**
 * Trigger a fresh page scan.
 * Clears any active profile, shows the loading spinner, and then either
 * populates results or shows an appropriate empty state.
 */
async function runScan() {
  showScanState("loading");

  // A fresh scan always starts with no active profile
  state.activeProfileId = null;
  await saveActiveId(null);
  refreshProfileBar();

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]?.id) {
      toast("No active tab", "err");
      showScanState("empty");
      return;
    }

    chrome.tabs.sendMessage(tabs[0].id, { type: "SCAN_FIELDS" }, (response) => {
      if (chrome.runtime.lastError || !response?.success) {
        toast("Cannot scan this page", "err");
        showScanState("empty");
        return;
      }

      const fields = response.fields ?? [];

      if (fields.length === 0) {
        state.scannedFields = [];
        showScanState("none");
        return;
      }

      // Attach value/dirty tracking to each field before rendering
      state.scannedFields = fields.map((f) => ({ ...f, value: "", dirty: false }));
      renderScanResults();
    });
  });
}
