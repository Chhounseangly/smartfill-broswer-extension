/**
 * popup.js — SmartFill entry point
 *
 * Only wires up DOM event listeners on DOMContentLoaded.
 * All business logic lives in the popup/ modules.
 *
 * Load order (defined in index.html):
 *   constants, utils, storage, ui, state, form,
 *   scanState, scanRender, scan, fill, profileBar,
 *   modals, csv, multiSelect  →  then this file.
 */

"use strict";

document.addEventListener("DOMContentLoaded", async () => {
  // ── Bootstrap ─────────────────────────────────────────────────────────────

  const base = await loadBase();
  writeLogin(base.login || {});
  writePersonal(base.personal || {});

  state.customProfiles = await loadCustomProfiles();
  state.activeProfileId = await loadActiveId();

  refreshProfileBar();

  if (state.activeProfileId && state.customProfiles[state.activeProfileId]) {
    await selectProfile(state.activeProfileId);
  } else {
    showScanState("empty");
  }

  // ── Tab switching ─────────────────────────────────────────────────────────

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document
        .querySelectorAll(".tab")
        .forEach((t) => t.classList.remove("active"));
      document
        .querySelectorAll(".tab-panel")
        .forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add("active");

      // Refresh the multi-select list whenever the Multi tab is opened
      // so it reflects any profiles added/deleted since last visit.
      if (tab.dataset.tab === "multi") renderMultiSelectList();
    });
  });

  // ── Password show/hide toggle ─────────────────────────────────────────────

  document.getElementById("togglePass").addEventListener("click", () => {
    const inp = document.getElementById("login-password");
    const btn = document.getElementById("togglePass");

    const isHidden = inp.type === "password";

    inp.type = isHidden ? "text" : "password";
    btn.textContent = isHidden ? "🫣" : "😳";
  });

  // ── Scan buttons ──────────────────────────────────────────────────────────

  ["btnScan", "btnRescan1", "btnRescan2"].forEach((id) =>
    document.getElementById(id)?.addEventListener("click", runScan),
  );

  // ── Profile bar: dropdown + action buttons ────────────────────────────────

  document.getElementById("profileSelect").addEventListener("change", (e) => {
    if (e.target.value) selectProfile(e.target.value);
  });

  document.getElementById("btnRenameProfile").addEventListener("click", () => {
    if (state.activeProfileId) showRenameModal(state.activeProfileId);
  });

  document
    .getElementById("btnDuplicateProfile")
    ?.addEventListener("click", () => {
      if (state.activeProfileId) showDuplicateModal(state.activeProfileId);
    });

  document.getElementById("btnDeleteProfile").addEventListener("click", () => {
    if (state.activeProfileId) showDeleteModal(state.activeProfileId);
  });

  // ── Save buttons (Login / Personal / Custom) ──────────────────────────────

  document.querySelectorAll(".btn-save").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const section = btn.dataset.section;

      if (section === "login") {
        const current = await loadBase();
        current.login = readLogin();
        await saveBase(current);
        toast("Login saved");
      } else if (section === "personal") {
        const current = await loadBase();
        current.personal = readPersonal();
        await saveBase(current);
        toast("Personal saved");
      } else if (section === "custom") {
        showSaveModal();
      }
    });
  });

  // ── Fill buttons ──────────────────────────────────────────────────────────

  document.querySelectorAll(".btn-fill-all").forEach((btn) => {
    btn.addEventListener("click", async () => {
      // btnFillSelected (Multi tab) has its own dedicated handler
      if (btn.id === "btnFillSelected") return;

      const base = await loadBase();
      base.login = readLogin();
      base.personal = readPersonal();

      const customFields = state.scannedFields.filter(
        (f) => f.selector && (f.dirty || f.value),
      );

      sendFill(btn.dataset.mode, base, customFields);
    });
  });

  // ── CSV export / import ───────────────────────────────────────────────────

  document
    .getElementById("btnExport")
    .addEventListener("click", exportProfileToCSV);
  document
    .getElementById("importFile")
    .addEventListener("change", handleImportCSV);

  // ── Multi tab buttons ─────────────────────────────────────────────────────

  document
    .getElementById("btnFillSelected")
    .addEventListener("click", fillSelectedProfiles);

  document.getElementById("btnSelectAll").addEventListener("click", () => {
    Object.keys(state.customProfiles).forEach((id) =>
      multiState.selectedIds.add(id),
    );
    renderMultiSelectList();
  });

  document.getElementById("btnSelectNone").addEventListener("click", () => {
    multiState.selectedIds.clear();
    renderMultiSelectList();
  });

  document.addEventListener("focusin", function (e) {
      if (e.target.matches(".select-wrapper select")) {
          const arrow = e.target.parentElement.querySelector(".arrow");
          arrow.classList.add("open");
      }
  });

  document.addEventListener("focusout", function (e) {
      if (e.target.matches(".select-wrapper select")) {
          const arrow = e.target.parentElement.querySelector(".arrow");
          arrow.classList.remove("open");
      }
  });
});
