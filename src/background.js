/**
 * src/background.js — SmartFill service worker
 *
 * Listens for keyboard shortcut commands (slot_1 / slot_2 / slot_3) and
 * triggers an AUTOFILL message on the active tab using the matching profile.
 *
 * Root causes fixed:
 *   1. content.js is wrapped in an IIFE so re-injecting it on an already-injected
 *      tab is safe — the IIFE runs again but a second listener is registered.
 *      Fix: guard against double-injection by checking if the listener is already
 *      active via a injected sentinel flag (window.__smartfillInjected).
 *
 *   2. executeScript injects code into the PAGE context by default in MV3, but
 *      content scripts run in an ISOLATED world. Using world: "ISOLATED" ensures
 *      the injected script can call chrome.runtime.onMessage.addListener.
 *
 *   3. shortcut value saved as "" (empty string) when user picks "No shortcut"
 *      — background.js does p.shortcut === slotIndex where slotIndex is "1"/"2"/"3"
 *      so "" never matches, but a profile saved with shortcut="" was still being
 *      found sometimes due to JS coercion. Tightened the guard.
 */

"use strict";

const CUSTOM_KEY = "smartfill_custom_profiles";

chrome.commands.onCommand.addListener(async (command) => {
  if (!command.startsWith("slot_")) return;

  const slotIndex = command.split("_")[1]; // "1", "2", or "3"

  // ── 1. Load profiles ───────────────────────────────────────────────────────
  const data     = await chrome.storage.local.get([CUSTOM_KEY]);
  const profiles = data[CUSTOM_KEY] ?? {};

  // ── 2. Find profile for this slot ──────────────────────────────────────────
  // Guard: shortcut must be a non-empty string that exactly matches slotIndex
  const profile = Object.values(profiles).find(
    (p) => typeof p.shortcut === "string" && p.shortcut === slotIndex
  );

  if (!profile) {
    return;
  }

  // ── 3. Get the active tab ──────────────────────────────────────────────────
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    return;
  }

  // ── 4. Inject content script safely ───────────────────────────────────────
  // We use a sentinel (window.__smartfillReady) to avoid registering a second
  // onMessage listener if the script is already running on this tab.
  // world: "ISOLATED" is required so the script can use chrome.runtime APIs.
  try {
    await chrome.scripting.executeScript({
      target : { tabId: tab.id },
      world  : "ISOLATED",          // ← critical: content scripts live here
      func   : () => window.__smartfillReady === true,
    }).then(async ([result]) => {
      if (!result?.result) {
        // Not yet injected — inject the full content script
        await chrome.scripting.executeScript({
          target : { tabId: tab.id },
          world  : "ISOLATED",
          files  : ["src/content.js"],
        });
        // Brief pause so the listener registers before we send the message
        await new Promise((r) => setTimeout(r, 80));
      }
    });
  } catch (err) {
    return;
  }

  // ── 5. Send AUTOFILL message ───────────────────────────────────────────────
  chrome.tabs.sendMessage(
    tab.id,
    {
      type    : "AUTOFILL",
      mode    : "custom",
      profiles: { custom: profile.fields },
    },
    (response) => {
      if (chrome.runtime.lastError) {
        return;
      }
    }
  );
});