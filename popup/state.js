/**
 * popup/state.js
 * Shared mutable state for the Custom tab.
 *
 * Only one place holds these values — import this object anywhere state is needed.
 * Never duplicate these variables in other modules.
 *
 * Shape:
 *   state.customProfiles   { [id]: { name, shortcut?, fields[] } }
 *   state.activeProfileId  string | null
 *   state.scannedFields    Array<{ selector, label, tagType, options, value, dirty }>
 */

"use strict";

const state = {
  /** All saved custom profiles loaded from storage. */
  customProfiles: {},

  /** Id of the profile currently shown in the popup. null = unsaved scan. */
  activeProfileId: null,

  /** Fields from the last scan or the loaded profile. */
  scannedFields: [],
};
