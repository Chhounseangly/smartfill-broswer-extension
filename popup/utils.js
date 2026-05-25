/**
 * popup/utils.js
 * Pure helper functions — no DOM access, no chrome APIs.
 * Safe to unit-test in isolation.
 */

"use strict";

/**
 * Generate a short collision-resistant id.
 * Example output: "lc3k2f9"
 * @returns {string}
 */
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/**
 * Escape a value for safe insertion into an HTML attribute or text node.
 * @param {any} str
 * @returns {string}
 */
function escHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Wrap a CSV cell in double-quotes, escaping any internal quotes.
 * Uses the "always-quote" strategy for a safe round-trip.
 * @param {any} value
 * @returns {string}
 */
function escapeCSV(value = "") {
  return '"' + String(value).replace(/"/g, '""') + '"';
}

/**
 * Parse one line of CSV text into an array of cell strings.
 * Handles double-quoted fields and escaped quotes ("").
 * @param {string} line
 * @returns {string[]}
 */
function parseCSVRow(line) {
  const cells = [];
  let current  = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; } // escaped quote
      else if (ch === '"')                    { inQuotes = false; }
      else                                    { current += ch; }
    } else {
      if      (ch === '"') { inQuotes = true; }
      else if (ch === ',') { cells.push(current); current = ""; }
      else                 { current += ch; }
    }
  }

  cells.push(current);
  return cells;
}
