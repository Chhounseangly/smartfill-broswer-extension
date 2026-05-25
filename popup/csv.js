/**
 * popup/csv.js
 * Export the active custom profile to a .csv file,
 * and import a .csv file as a new custom profile.
 *
 * CSV columns: type, label, value, selector, options
 *
 * Depends on: state.js, storage.js, ui.js, utils.js, profileBar.js
 */

"use strict";

// ── Export ────────────────────────────────────────────────────────────────────

/**
 * Download the active profile's fields as a .csv file.
 * Shows a toast and returns early if no profile is selected.
 */
function exportProfileToCSV() {
  if (!state.activeProfileId || !state.customProfiles[state.activeProfileId]) {
    toast("No profile selected", "err");
    return;
  }

  const profile = state.customProfiles[state.activeProfileId];

  const header = ["type", "label", "value", "selector", "options"]
    .map(escapeCSV).join(",");

  const rows = profile.fields.map((f) =>
    [
      f.tagType  || f.type || "",
      f.label    || "",
      f.value    || "",
      f.selector || "",
      f.options?.length ? JSON.stringify(f.options) : "",
    ].map(escapeCSV).join(",")
  );

  const csv  = [header, ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url  = URL.createObjectURL(blob);

  // Trigger download via a temporary anchor
  const a = Object.assign(document.createElement("a"), {
    href:     url,
    download: `${profile.name || "profile"}.csv`,
  });
  a.click();
  URL.revokeObjectURL(url);
}

// ── Import ────────────────────────────────────────────────────────────────────

/**
 * Handle a file chosen via the import file input.
 * Parses the CSV, creates a new profile, and activates it.
 * @param {Event} event  The "change" event from the file input.
 */
async function handleImportCSV(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const text  = await file.text();
    const lines = text.replace(/\r/g, "").split("\n").filter(Boolean);

    if (lines.length < 2) {
      toast("CSV is empty", "err");
      return;
    }

    // Build a column-index lookup from the header row
    const header = parseCSVRow(lines[0]).map((h) => h.trim().toLowerCase());
    const col    = (name) => header.indexOf(name);

    const iType  = col("type");
    const iLabel = col("label");
    const iVal   = col("value");
    const iSel   = col("selector");
    const iOpts  = col("options");

    // Parse data rows, skipping any with no label
    const fields = lines.slice(1).reduce((acc, line) => {
      const cells = parseCSVRow(line);
      const label = cells[iLabel] ?? "";
      if (!label) return acc;

      let options = [];
      if (iOpts >= 0 && cells[iOpts]) {
        try { options = JSON.parse(cells[iOpts]); } catch { /* skip malformed JSON */ }
      }

      acc.push({
        tagType:  cells[iType] || "text",
        label,
        value:    cells[iVal]  || "",
        selector: cells[iSel]  || "",
        options,
        dirty: true,
      });
      return acc;
    }, []);

    if (fields.length === 0) {
      toast("No valid fields found in CSV", "err");
      return;
    }

    const id = genId();
    state.customProfiles[id] = {
      name: file.name.replace(/\.[^/.]+$/, ""), // use filename (without extension) as profile name
      fields,
    };

    await saveCustomProfiles(state.customProfiles);
    state.activeProfileId = id;
    await saveActiveId(id);

    refreshProfileBar();
    await selectProfile(id);
    toast("Import successful ✓", "ok");

  } catch (err) {
    console.error("[SmartFill] CSV import error:", err);
    toast("Import failed", "err");

  } finally {
    event.target.value = ""; // reset so the same file can be imported again
  }
}
