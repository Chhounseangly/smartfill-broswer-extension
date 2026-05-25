/**
 * popup/constants.js
 * All shared keys and static data used across popup modules.
 * Import from here — never hardcode keys elsewhere.
 */

"use strict";

/** chrome.storage.local key for login + personal data. */
const STORAGE_KEY = "smartfill_profiles";

/** chrome.storage.local key for custom profiles map: { [id]: { name, shortcut, fields[] } } */
const CUSTOM_KEY = "smartfill_custom_profiles";

/** chrome.storage.local key for the currently active profile id. */
const ACTIVE_KEY = "smartfill_active_profile";

/**
 * Personal-info field keys.
 * Order must match the HTML input ids: p-<key>
 */
const PERSONAL_FIELDS = [
  "firstName", "lastName", "email", "phone",
  "address", "city", "state", "zip", "country", "company",
];
