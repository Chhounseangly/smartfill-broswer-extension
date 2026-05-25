/**
 * popup/ui.js
 * Global UI feedback: toast notifications and the header status badge.
 */

"use strict";

/**
 * Show a temporary toast notification at the top of the popup.
 * @param {string}       msg   Message to display.
 * @param {"ok"|"err"}   type  Visual style.
 */
function toast(msg, type = "ok") {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = `toast show ${type}`;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => { el.className = "toast"; }, 2400);
}

/**
 * Update the header status badge text and colour class.
 * @param {string} text  Label to show (e.g. "ready", "filling…", "done ✓").
 * @param {string} cls   Optional CSS class: "" | "success" | "error".
 */
function setStatus(text, cls = "") {
  const el = document.getElementById("statusBadge");
  el.textContent = text;
  el.className = `status ${cls}`;
}
