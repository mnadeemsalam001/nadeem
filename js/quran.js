// Quran position tracking (from QURAN_POSITION_CUTOVER). Nadeem logs the last page of his
// running recitation ("manzil") instead of a page count, plus a separate counter for
// random reading elsewhere. Each day stores:
//   quran_start_page   last page finished before today (filled in from earlier days)
//   quran_last_page    last page finished today (+/- in the app, wraps 611 -> 2)
//   quran_manzil_pages pages between the two (computed)
//   quran_extra_pages  other pages read today (random reading)
//   quran_pages        manzil + extra = the day's total (computed) - still what scoring,
//                      WhatsApp and the sheet's Daily_Report use, exactly as before.
// Only manzil pages move the position (the sheet's Quran tab reads quran_manzil_pages).
import {
  isFieldPresent, QURAN_FIRST_PAGE, QURAN_LAST_PAGE, QURAN_ANCHOR, QURAN_POSITION_CUTOVER,
} from "./config.js";

const PAGES_PER_KHATM = QURAN_LAST_PAGE - QURAN_FIRST_PAGE + 1;

// Undated entries (tests) count as current, like the other cutovers.
export function usesQuranPosition(date) {
  return !(typeof date === "string" && date !== "" && date < QURAN_POSITION_CUTOVER);
}

// Pages read going from `after` (last page finished before) to `last`, wrapping at the
// end of a khatm: after 605, last 4 = 606..611 + 2..4 = 9 pages.
export function pagesBetween(after, last) {
  if (last >= after) return last - after;
  return (QURAN_LAST_PAGE - after) + (last - QURAN_FIRST_PAGE + 1);
}

// The page `count` pages on from `page`, wrapping 611 -> 2.
export function advancePage(page, count) {
  if (count <= 0) return page;
  const offset = (Math.max(page, QURAN_FIRST_PAGE - 1) - QURAN_FIRST_PAGE + count) % PAGES_PER_KHATM;
  return QURAN_FIRST_PAGE + offset;
}

// One tap of + / - on the last page.
export function stepPage(page, direction) {
  const next = page + direction;
  if (next > QURAN_LAST_PAGE) return QURAN_FIRST_PAGE;
  if (next < QURAN_FIRST_PAGE) return QURAN_LAST_PAGE;
  return next;
}

// Last page finished before `date`: walk forward from the anchor through the saved days.
// A day with a last page sets the position; a day saved before this feature existed (only a
// page count) moves it on by that count.
export function previousLastPage(date, entries) {
  if (typeof date !== "string" || !(date > QURAN_ANCHOR.date)) return null;
  let page = QURAN_ANCHOR.lastPage;
  const days = entries
    .filter((e) => typeof e.date === "string" && e.date > QURAN_ANCHOR.date && e.date < date)
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const e of days) {
    if (isFieldPresent(e.quran_last_page)) page = Number(e.quran_last_page);
    else if (isFieldPresent(e.quran_pages)) page = advancePage(page, Number(e.quran_pages));
  }
  return page;
}

// Recomputes manzil + total from the position fields. Mutates and returns the entry; leaves
// entries without position fields (older days, tests) alone.
export function applyQuranPosition(entry) {
  if (!isFieldPresent(entry.quran_start_page) || !isFieldPresent(entry.quran_last_page)) return entry;
  entry.quran_manzil_pages = pagesBetween(Number(entry.quran_start_page), Number(entry.quran_last_page));
  entry.quran_pages = entry.quran_manzil_pages + (Number(entry.quran_extra_pages) || 0);
  return entry;
}

// Fills in the position fields for a day being opened in the app. `saved` is the stored
// entry (or null for a new day); `entries` = every saved day.
export function prepareQuranEntry(entry, saved, entries) {
  if (!usesQuranPosition(entry.date)) return entry;
  if (!isFieldPresent(entry.quran_start_page)) {
    const previous = previousLastPage(entry.date, entries);
    if (previous === null) return entry;
    entry.quran_start_page = previous;
  }
  if (!isFieldPresent(entry.quran_last_page)) {
    // New day: nothing read yet. A day saved before this feature: its pages count as manzil.
    const logged = saved && isFieldPresent(saved.quran_pages) ? Number(saved.quran_pages) : 0;
    entry.quran_last_page = advancePage(Number(entry.quran_start_page), logged);
  }
  if (!isFieldPresent(entry.quran_extra_pages)) entry.quran_extra_pages = 0;
  return applyQuranPosition(entry);
}
