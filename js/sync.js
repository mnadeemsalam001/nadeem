import { getUnsyncedEntries, markSynced } from "./db.js";
import { SYNC_ENDPOINT_URL, SYNC_SECRET, SYNC_TAG } from "./app-config.js";
import { calculateDailyScore } from "./scoring.js";
import { SCORE_CONFIG } from "./config.js";
import { buildDailyReport } from "./report.js";

// Virtue/sin tracking is paused (Virtues sheet removed) - js/virtue.js and
// VIRTUE_CONFIG are kept as-is for when it's re-enabled, just not called from here.
async function postEntry(entry) {
  const { total, categoryTotals } = calculateDailyScore(entry, SCORE_CONFIG);
  const res = await fetch(SYNC_ENDPOINT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" }, // avoids a CORS preflight to Apps Script
    body: JSON.stringify({
      ...entry,
      secret: SYNC_SECRET,
      total_score: total,
      category_scores: categoryTotals,
      report: buildDailyReport(entry, total),
    }),
  });
  if (!res.ok) throw new Error(`Sync failed: ${res.status}`);
}

// Pushes every finalized-but-unsynced entry. Safe to call repeatedly - already-synced
// entries are skipped, and a failure on one entry doesn't block the others.
export async function trySyncAll() {
  if (!SYNC_ENDPOINT_URL || !navigator.onLine) return;
  const pending = await getUnsyncedEntries();
  for (const entry of pending) {
    try {
      await postEntry(entry);
      await markSynced(entry.date);
    } catch (err) {
      console.warn("Sync retry pending for", entry.date, err);
    }
  }
}

// Registers a one-off Background Sync so Chrome/Android retries even after the
// page is closed. Falls back silently where Background Sync isn't supported (e.g. iOS) -
// the 'online' listener registered in app.js covers that case whenever the app is open.
export async function requestBackgroundSync() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    if ("sync" in registration) {
      await registration.sync.register(SYNC_TAG);
    }
  } catch (err) {
    console.warn("Background sync registration unavailable", err);
  }
}
