/**
 * popup/scanRender.js
 * Renders the scanned-field list and wires up per-row value and clear listeners.
 *
 * Depends on: state.js, storage.js, utils.js
 */

"use strict";

// ── Row builders ──────────────────────────────────────────────────────────────

/**
 * Build the complete HTML row for one scanned field.
 * @param {{ tagType, label, options, value }} field
 * @param {number} index
 * @returns {HTMLElement}
 */
function buildScanRow(field, index) {
  const isSelect = field.tagType === "select" && field.options?.length > 0;

  const row = document.createElement("div");
  row.className = "scan-row";
  row.innerHTML = `
    <div class="scan-row-header">
      <span class="field-type-badge">${escHtml(field.tagType)}</span>
      <span class="field-label" title="${escHtml(field.label)}">${escHtml(field.label)}</span>
    </div>
    ${isSelect ? buildSelectInput(field, index) : buildTextInput(field, index)}
  `;
  return row;
}

/**
 * @param {{ options, value }} field
 * @param {number} index
 * @returns {string} HTML string
 */
function buildSelectInput(field, index) {
  const options = field.options
    .map((o) =>
      `<option value="${escHtml(o.value)}" ${o.value === field.value ? "selected" : ""}>${escHtml(o.text)}</option>`
    )
    .join("");

  return `
    <div class="field-input-row">
      <div class="select-wrapper">
        <select data-idx="${index}" class="${field.value ? "has-value" : ""}">
          <option value="">— choose —</option>${options}
        </select>
        <span class="arrow">▼</span>
      </div>
      <button class="btn-clear-field icon-btn danger" data-idx="${index}" title="Clear field">✕</button>
    </div>`;
}

/**
 * @param {{ value }} field
 * @param {number} index
 * @returns {string} HTML string
 */
function buildTextInput(field, index) {
  return `
    <div class="field-input-row">
      <input type="text" placeholder="Enter value…"
        value="${escHtml(field.value || "")}" data-idx="${index}"
        class="${field.value ? "has-value" : ""}" />
      <button class="btn-clear-field icon-btn danger" data-idx="${index}" title="Clear field">✕</button>
    </div>`;
}

// ── Listeners ─────────────────────────────────────────────────────────────────

/**
 * Wire up change and clear listeners for every row in the list.
 * Must be called after each full re-render.
 * @param {HTMLElement} list  The #scanList container element.
 */
function attachScanListeners(list) {
  // Value changes (text input + select)
  list.querySelectorAll('input[type="text"], select').forEach((input) => {
    const onChange = (e) => {
      const idx = Number(e.target.dataset.idx);
      updateFieldValue(idx, e.target.value);
      e.target.classList.toggle("has-value", Boolean(e.target.value));
    };
    input.addEventListener("input",  onChange);
    input.addEventListener("change", onChange);
  });

  // Per-row ✕ clear button
  list.querySelectorAll(".btn-clear-field").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx     = Number(btn.dataset.idx);
      const sibling = list.querySelector(`[data-idx="${idx}"]:not(.btn-clear-field)`);
      if (sibling) { sibling.value = ""; sibling.classList.remove("has-value"); }
      updateFieldValue(idx, "");
      clearFieldOnPage(state.scannedFields[idx].selector);
    });
  });
}

// ── State mutators ────────────────────────────────────────────────────────────

/**
 * Update one field's value in memory and auto-save to storage if a profile is active.
 * @param {number} idx
 * @param {string} value
 */
function updateFieldValue(idx, value) {
  state.scannedFields[idx].value = value;
  state.scannedFields[idx].dirty = true;

  if (state.activeProfileId && state.customProfiles[state.activeProfileId]) {
    state.customProfiles[state.activeProfileId].fields[idx].value = value;
    state.customProfiles[state.activeProfileId].fields[idx].dirty = true;
    saveCustomProfiles(state.customProfiles); // fire-and-forget
  }
}

/**
 * Tell the content script to blank a single field on the live page.
 * @param {string} selector
 */
function clearFieldOnPage(selector) {
  if (!selector) return;
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]?.id) return;
    chrome.tabs.sendMessage(tabs[0].id, { type: "CLEAR_FIELD", selector });
  });
}

// ── Main render ───────────────────────────────────────────────────────────────

/**
 * Rebuild the entire scan-results list from state.scannedFields.
 * Updates the field count badge and switches to the "results" state.
 */
function renderScanResults() {
  const list = document.getElementById("scanList");
  list.innerHTML = "";

  state.scannedFields.forEach((field, index) => {
    list.appendChild(buildScanRow(field, index));
  });

  attachScanListeners(list);

  const count = state.scannedFields.length;
  document.getElementById("scanCount").textContent =
    `${count} field${count !== 1 ? "s" : ""} detected`;

  showScanState("results");
}
