/**
 * popup/fill.js
 * Sends an AUTOFILL message to the active tab's content script.
 *
 * Depends on: ui.js
 */

"use strict";

/**
 * Instruct the content script to fill fields on the current page.
 *
 * @param {"login"|"personal"|"custom"|"all"} mode
 * @param {{ login: object, personal: object }}       base          Login + personal profile data.
 * @param {Array<{ selector: string, value: string }>} customFields  Custom fields to fill.
 */
function sendFill(mode, base, customFields) {
  setStatus("filling…");

  const profiles = { ...base, custom: customFields };

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]?.id) {
      toast("No active tab", "err");
      setStatus("error", "error");
      return;
    }

    chrome.tabs.sendMessage(
      tabs[0].id,
      { type: "AUTOFILL", mode, profiles },
      (response) => {
        if (chrome.runtime.lastError) {
          toast("Cannot fill this page", "err");
          setStatus("error", "error");
          return;
        }

        if (response?.success) {
          const n = response.filled;
          toast(`Filled ${n} field${n !== 1 ? "s" : ""}`, "ok");
          setStatus("done ✓", "success");
          setTimeout(() => setStatus("ready"), 3000);
        } else {
          toast(`Fill failed: ${response?.error ?? "unknown error"}`, "err");
          setStatus("error", "error");
        }
      }
    );
  });
}
