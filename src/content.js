/**
 * src/content.js — SmartFill content script
 *
 * Injected into every page. Responds to three message types:
 *   SCAN_FIELDS  → returns unknown form fields to the popup
 *   AUTOFILL     → fills login / personal / custom / all fields
 *   CLEAR_FIELD  → clears a single field by CSS selector
 *
 * Sections (Ctrl+F to jump):
 *   § FIELD MAPS
 *   § FIELD MATCHING
 *   § SCAN UNKNOWN FIELDS
 *   § APPLY VALUE
 *   § AUTOFILL STRATEGIES
 *   § MESSAGE LISTENER
 */

"use strict";

(function () {

  // Guard: if already injected on this tab, do nothing.
  // Prevents a second onMessage listener being registered when background.js
  // injects the script into a tab that already had it from the manifest.
  if (window.__smartfillReady) return;
  window.__smartfillReady = true;

  // ──────────────────────────────────────────────────────────────────────────
  // § FIELD MAPS
  // Each entry maps a list of identifier keywords to a profile key.
  // Add new mappings here when you need to support more field types.
  // ──────────────────────────────────────────────────────────────────────────

  const LOGIN_MAP = [
    { keys: ["username", "user", "login", "email", "user_email", "email_address"], profileKey: "username" },
    { keys: ["password", "pass", "pwd"],                                            profileKey: "password" },
    { keys: ["email", "e-mail", "user_email", "email_address"],                    profileKey: "email"    },
  ];

  const PERSONAL_MAP = [
    { keys: ["firstname",  "first_name", "fname",    "given-name"],      profileKey: "firstName" },
    { keys: ["lastname",   "last_name",  "lname",    "family-name"],     profileKey: "lastName"  },
    { keys: ["email",      "e-mail",     "email_address"],               profileKey: "email"     },
    { keys: ["phone",      "telephone",  "mobile",   "tel", "phonenumber"], profileKey: "phone"  },
    { keys: ["address",    "street",     "address1", "street-address"],  profileKey: "address"   },
    { keys: ["city",       "town"],                                       profileKey: "city"      },
    { keys: ["state",      "province",   "region"],                      profileKey: "state"     },
    { keys: ["zip",        "postal",     "postcode", "zip_code", "postal-code"], profileKey: "zip" },
    { keys: ["country"],                                                  profileKey: "country"   },
    { keys: ["company",    "organization", "organisation"],              profileKey: "company"   },
  ];

  /** All known field keywords flattened — used to skip fields already handled. */
  const ALL_KNOWN_KEYS = [
    ...LOGIN_MAP.flatMap((m) => m.keys),
    ...PERSONAL_MAP.flatMap((m) => m.keys),
  ];

  // ──────────────────────────────────────────────────────────────────────────
  // § FIELD MATCHING
  // ──────────────────────────────────────────────────────────────────────────

  /** Lowercase and strip spaces/dashes/underscores for fuzzy comparison. */
  function normalise(str) {
    return String(str).toLowerCase().replace(/[\s\-_]/g, "");
  }

  /**
   * Collect the identifying strings for a form element.
   * We check: name, id, placeholder, autocomplete, aria-label, data-field.
   */
  function getFieldIdentifiers(el) {
    return [
      el.name,
      el.id,
      el.placeholder,
      el.autocomplete,
      el.getAttribute("aria-label"),
      el.getAttribute("data-field"),
    ].filter(Boolean).map(normalise);
  }

  /**
   * Return the profileKey if the element matches any entry in `map`, else null.
   * @param {HTMLElement} el
   * @param {Array}       map  LOGIN_MAP or PERSONAL_MAP
   */
  function matchField(el, map) {
    const ids = getFieldIdentifiers(el);
    for (const { keys, profileKey } of map) {
      for (const key of keys) {
        if (ids.some((id) => id.includes(normalise(key)))) return profileKey;
      }
    }
    return null;
  }

  /** Returns true when the element is already handled by Login or Personal maps. */
  function isKnownField(el) {
    const ids = getFieldIdentifiers(el);
    return ALL_KNOWN_KEYS.some((k) => ids.some((id) => id.includes(normalise(k))));
  }

  // ──────────────────────────────────────────────────────────────────────────
  // § SCAN UNKNOWN FIELDS
  // ──────────────────────────────────────────────────────────────────────────

  /** Types to skip — not user-fillable. */
  const SKIP_TYPES = new Set([
    "submit", "button", "reset", "image", "hidden",
    "checkbox", "radio", "file",
  ]);

  /** Build a human-readable label for an element. */
  function buildLabel(el) {
    if (el.id) {
      const lbl = document.querySelector(`label[for="${el.id}"]`);
      if (lbl) return lbl.textContent.trim();
    }
    const parentLabel = el.closest("label");
    if (parentLabel) {
      const text = parentLabel.textContent.replace(el.value, "").trim();
      if (text) return text;
    }
    return (
      el.getAttribute("aria-label") ||
      el.placeholder ||
      el.name        ||
      el.id          ||
      `Field #${Math.random().toString(36).slice(2, 6)}`
    );
  }

  /**
   * Build a unique CSS selector for an element.
   * Prefers #id → [name] → nth-of-type path.
   */
  function buildSelector(el) {
    if (el.id)   return `#${CSS.escape(el.id)}`;
    if (el.name) return `${el.tagName.toLowerCase()}[name="${el.name}"]`;

    const parts = [];
    let node = el;
    while (node && node !== document.body) {
      let segment = node.tagName.toLowerCase();
      if (node.id) {
        parts.unshift(`#${CSS.escape(node.id)}`);
        break;
      }
      const siblings = Array.from(node.parentNode?.children ?? []).filter(
        (c) => c.tagName === node.tagName
      );
      if (siblings.length > 1) {
        segment += `:nth-of-type(${siblings.indexOf(node) + 1})`;
      }
      parts.unshift(segment);
      node = node.parentNode;
    }
    return parts.join(" > ");
  }

  /**
   * Scan the page for visible, writable fields not covered by Login/Personal.
   * @returns {Array<{selector, label, tagType, options}>}
   */
  function scanUnknownFields() {
    const results = [];
    const seen    = new Set();

    document.querySelectorAll("input, textarea, select").forEach((el) => {
      if (SKIP_TYPES.has(el.type))                       return;
      if (el.disabled || el.readOnly)                    return;
      if (!el.offsetParent && el.type !== "hidden")      return;
      if (isKnownField(el))                              return;
      if (el.value?.trim())                              return; // already filled

      const selector = buildSelector(el);
      if (seen.has(selector)) return;
      seen.add(selector);

      const tagType = el.tagName === "SELECT"
        ? "select"
        : el.tagName === "TEXTAREA"
          ? "textarea"
          : el.type || "text";

      const options = el.tagName === "SELECT"
        ? Array.from(el.options)
            .map((o) => ({ value: o.value, text: o.text.trim() }))
            .filter((o) => o.value)
        : [];

      results.push({ selector, label: buildLabel(el), tagType, options });
    });

    return results;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // § APPLY VALUE
  // ──────────────────────────────────────────────────────────────────────────

  /**
   * Set the value of an input, textarea, or select element and fire the
   * events that React / Vue / Angular listen for.
   *
   * Note: we intentionally do NOT call el.focus() because that closes the popup.
   *
   * @param {HTMLElement} el
   * @param {string|null|undefined} value  pass "" to clear
   * @returns {boolean} true if the value was applied
   */
  function applyValue(el, value) {
    const strVal = value == null ? "" : String(value);

    if (el.tagName === "SELECT") {
      if (strVal === "") {
        el.selectedIndex = 0;
      } else {
        const norm  = normalise(strVal);
        const match = Array.from(el.options).find(
          (o) => normalise(o.text).includes(norm) || normalise(o.value).includes(norm)
        );
        if (!match) return false;
        el.value = match.value;
      }
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    // input / textarea — use the native property setter to bypass framework internal state
    const proto = el.tagName === "TEXTAREA"
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    nativeSetter ? nativeSetter.call(el, strVal) : (el.value = strVal);

    el.dispatchEvent(new Event("input",  { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur",   { bubbles: true }));
    return true;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // § AUTOFILL STRATEGIES
  // ──────────────────────────────────────────────────────────────────────────

  function autofillLogin(profile) {
    let filled = 0;
    document.querySelectorAll("input").forEach((el) => {
      const key = matchField(el, LOGIN_MAP);
      if (key && profile[key] && applyValue(el, profile[key])) filled++;
    });
    return filled;
  }

  function autofillPersonal(profile) {
    let filled = 0;
    document.querySelectorAll("input, textarea, select").forEach((el) => {
      const key = matchField(el, PERSONAL_MAP);
      if (key && profile[key] && applyValue(el, profile[key])) filled++;
    });
    return filled;
  }

  function autofillCustom(customFields = []) {
    let filled = 0;
    customFields.forEach(({ selector, value }) => {
      if (!selector) return;
      try {
        const el = document.querySelector(selector);
        if (!el) return;
        const strVal = value == null ? "" : String(value);
        if (applyValue(el, strVal) && strVal !== "") filled++;
      } catch {
        // Silently ignore invalid selectors
      }
    });
    return filled;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // § MESSAGE LISTENER
  // ──────────────────────────────────────────────────────────────────────────

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {

    if (message.type === "SCAN_FIELDS") {
      try {
        sendResponse({ success: true, fields: scanUnknownFields() });
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
      return true;
    }

    if (message.type === "AUTOFILL") {
      const { mode, profiles } = message;
      let filled = 0;
      try {
        if      (mode === "login")    filled = autofillLogin(profiles.login);
        else if (mode === "personal") filled = autofillPersonal(profiles.personal);
        else if (mode === "custom")   filled = autofillCustom(profiles.custom);
        else if (mode === "all") {
          filled += autofillLogin(profiles.login);
          filled += autofillPersonal(profiles.personal);
          filled += autofillCustom(profiles.custom);
        }
        sendResponse({ success: true, filled });
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
      return true;
    }

    if (message.type === "CLEAR_FIELD") {
      try {
        const el = document.querySelector(message.selector);
        if (el) applyValue(el, "");
      } catch {
        // Silently ignore invalid selectors
      }
      return true;
    }
  });

})();