/**
 * popup/storage.js
 * Thin Promise wrappers around chrome.storage.local.
 * All reads and writes go through here — nowhere else touches chrome.storage directly.
 */

"use strict";

// ── Low-level store ───────────────────────────────────────────────────────────

const store = {
  /** @returns {Promise<any>} */
  get: (key) =>
    new Promise((resolve) =>
      chrome.storage.local.get([key], (data) => resolve(data[key]))
    ),

  /** @returns {Promise<void>} */
  set: (key, value) =>
    new Promise((resolve) =>
      chrome.storage.local.set({ [key]: value }, resolve)
    ),
};

// ── Default data shape ────────────────────────────────────────────────────────

function defaultProfiles() {
  return {
    login: { username: "", password: "", email: "" },
    personal: {
      firstName: "", lastName: "", email: "",    phone: "",
      address:   "", city:      "", state:   "", zip:     "",
      country:   "", company:   "",
    },
  };
}

// ── Public API ────────────────────────────────────────────────────────────────

/** @returns {Promise<{login, personal}>} */
async function loadBase() {
  return (await store.get(STORAGE_KEY)) || defaultProfiles();
}

/** @param {{login, personal}} data */
async function saveBase(data) {
  return store.set(STORAGE_KEY, data);
}

/** @returns {Promise<Object.<string, {name, shortcut?, fields[]}>>} */
async function loadCustomProfiles() {
  return (await store.get(CUSTOM_KEY)) || {};
}

/** @param {Object} profiles */
async function saveCustomProfiles(profiles) {
  return store.set(CUSTOM_KEY, profiles);
}

/** @returns {Promise<string|null>} */
async function loadActiveId() {
  return (await store.get(ACTIVE_KEY)) || null;
}

/** @param {string|null} id */
async function saveActiveId(id) {
  return store.set(ACTIVE_KEY, id);
}
