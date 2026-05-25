/**
 * popup/multiSelect.js
 * Multi-profile selector — lives in the "Multi" tab.
 *
 * The tab system (popup.js) handles showing/hiding this tab.
 * This module only manages:
 *   - the checklist of saved profiles
 *   - tracking which are checked (multiState.selectedIds)
 *   - merging and firing the combined fill
 *
 * Call renderMultiSelectList() whenever the tab becomes active
 * or profiles change so the list stays fresh.
 *
 * Public API:
 *   renderMultiSelectList()  — rebuild the checklist DOM
 *   fillSelectedProfiles()   — merge checked profiles and fill
 *   multiState               — { selectedIds: Set }
 *
 * Depends on: state.js, fill.js, storage.js, ui.js, utils.js
 */

"use strict";

// ── Shared state ──────────────────────────────────────────────────────────────

const multiState = {
  /** Set of profile ids currently checked. Persists across tab switches. */
  selectedIds: new Set(),
};

// ── Render ────────────────────────────────────────────────────────────────────

/**
 * Rebuild the checklist rows inside #multiSelectList.
 * Safe to call at any time — fully replaces existing rows.
 */
function renderMultiSelectList() {
  const list = document.getElementById("multiSelectList");
  if (!list) return;

  const ids = Object.keys(state.customProfiles);
  list.innerHTML = "";

  if (ids.length === 0) {
    list.innerHTML = `
      <div class="scan-empty" style="padding: 28px 0;">
        <div class="scan-icon">📋</div>
        <p>No saved profiles yet.<br/>Save a custom profile first.</p>
      </div>`;
    updateFillSelectedBtn();
    return;
  }

  // Remove any stale ids that no longer exist
  for (const id of multiState.selectedIds) {
    if (!state.customProfiles[id]) multiState.selectedIds.delete(id);
  }

  ids.forEach((id) => {
    const profile = state.customProfiles[id];
    const checked = multiState.selectedIds.has(id);
    const filledCount = profile.fields.filter((f) => f.value).length;

    const row = document.createElement("label");
    row.className = `multi-row${checked ? " multi-row--checked" : ""}`;
    row.innerHTML = `
      <input type="checkbox" class="multi-checkbox" value="${id}" ${checked ? "checked" : ""} />
      <span class="multi-name">${escHtml(profile.name)}</span>
      <span class="multi-count">${filledCount}/${profile.fields.length} field${profile.fields.length !== 1 ? "s" : ""}</span>
    `;

    row.querySelector("input").addEventListener("change", (e) => {
      if (e.target.checked) {
        multiState.selectedIds.add(id);
        row.classList.add("multi-row--checked");
      } else {
        multiState.selectedIds.delete(id);
        row.classList.remove("multi-row--checked");
      }
      updateFillSelectedBtn();
    });

    list.appendChild(row);
  });

  updateFillSelectedBtn();
}

/**
 * Update the Fill Selected button label and disabled state.
 */
function updateFillSelectedBtn() {
  const btn   = document.getElementById("btnFillSelected");
  const count = multiState.selectedIds.size;
  if (!btn) return;
  btn.disabled    = count === 0;
  btn.textContent = count > 0
    ? `⚡ Fill ${count} Profile${count !== 1 ? "s" : ""}`
    : "⚡ Fill Selected";
}

// ── Fill ──────────────────────────────────────────────────────────────────────

/**
 * Merge fields from all checked profiles then send one AUTOFILL message.
 * When two profiles share the same selector, the one checked later wins.
 */
async function fillSelectedProfiles() {
  if (multiState.selectedIds.size === 0) return;

  const merged = new Map(); // selector → field object
  for (const id of multiState.selectedIds) {
    const profile = state.customProfiles[id];
    if (!profile) continue;
    profile.fields.forEach((f) => {
      if (f.selector && f.value) merged.set(f.selector, f);
    });
  }

  const customFields = Array.from(merged.values());

  if (customFields.length === 0) {
    toast("Selected profiles have no filled values", "err");
    return;
  }

  const base = await loadBase();
  sendFill("custom", base, customFields);
}