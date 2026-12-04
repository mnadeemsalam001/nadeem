import { PRAYERS, CHILLA_ANCHOR, CHILLA_LENGTH, CHILLA_TASBEEHAT_FIELDS } from "./config.js";

// Chilla = a run of 40 clean days. Worked out from the saved entries each time the WhatsApp
// button is pressed, counting forward day by day from CHILLA_ANCHOR (the last count Nadeem
// gave). Only these break the run (day back to 0, same chilla number):
//   - any of the 5 farz prayers Qaza (tier 1 on both the old and new scale)
//   - any of Istighfar / Durood / 3rd Kalima / 1st Kalima missed, morning or evening
//   - Zikr Bil Jahr missed
// A date with no saved entry counts as a break (nothing recorded = not done).
// After day 40 the next day starts the next chilla: chilla + 1, counting from 0 again.

export function breaksChilla(entry) {
  if (!entry) return true;
  if (PRAYERS.some((p) => entry[`${p}_tier`] === 1)) return true;
  if (CHILLA_TASBEEHAT_FIELDS.some((key) => !entry[key])) return true;
  return !entry.zikr_bil_jahr;
}

function nextDate(date) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

// entryFor(date) returns that day's entry or null. Returns null for dates before the anchor.
export function chillaFor(date, entryFor, anchor = CHILLA_ANCHOR) {
  if (typeof date !== "string" || date < anchor.date) return null;
  let { chilla, day } = anchor;
  for (let d = anchor.date; d < date;) {
    d = nextDate(d);
    if (day >= CHILLA_LENGTH) {
      chilla += 1;
      day = 0;
    }
    day = breaksChilla(entryFor(d)) ? 0 : day + 1;
  }
  return { chilla, day };
}
