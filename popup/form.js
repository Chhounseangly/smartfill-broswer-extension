/**
 * popup/form.js
 * Read from and write to the Login and Personal tab form inputs.
 * All DOM ids for form fields are managed here.
 */

"use strict";

// ── Internal helper ───────────────────────────────────────────────────────────

/**
 * Get or set an input value by element id.
 *   fieldValue("some-id")        → returns current value string
 *   fieldValue("some-id", "hi")  → sets value, returns undefined
 * @param {string} id
 * @param {string} [val]
 * @returns {string|undefined}
 */
function fieldValue(id, val) {
  const el = document.getElementById(id);
  if (val === undefined) return el?.value ?? "";
  if (el) el.value = val;
}

// ── Login ─────────────────────────────────────────────────────────────────────

/**
 * Read current Login tab values from the DOM.
 * @returns {{ username: string, password: string, email: string }}
 */
function readLogin() {
  return {
    username: fieldValue("login-username"),
    password: fieldValue("login-password"),
    email:    fieldValue("login-email"),
  };
}

/**
 * Populate the Login tab inputs from stored data.
 * @param {{ username?: string, password?: string, email?: string }} data
 */
function writeLogin(data = {}) {
  fieldValue("login-username", data.username || "");
  fieldValue("login-password", data.password || "");
  fieldValue("login-email",    data.email    || "");
}

// ── Personal ──────────────────────────────────────────────────────────────────

/**
 * Read current Personal tab values from the DOM.
 * Uses PERSONAL_FIELDS to iterate — add new fields there, not here.
 * @returns {Object.<string, string>}
 */
function readPersonal() {
  const result = {};
  PERSONAL_FIELDS.forEach((key) => { result[key] = fieldValue(`p-${key}`); });
  return result;
}

/**
 * Populate the Personal tab inputs from stored data.
 * @param {Object.<string, string>} data
 */
function writePersonal(data = {}) {
  PERSONAL_FIELDS.forEach((key) => fieldValue(`p-${key}`, data[key] || ""));
}
