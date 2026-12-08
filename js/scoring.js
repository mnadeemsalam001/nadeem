import {
  PRAYERS,
  AZKHAR_COUNT_FIELDS,
  TASBEEHAT_SESSION_FIELDS,
  SURAH_FIELDS,
  NAWAFIL_FIELDS,
  ZIKR_FIELDS,
  LEGACY_ZIKR_FIELDS,
  HIFAZAT_FIELDS,
  SLEEP_AZKHAR_FIELDS,
  MASNOON_AIMAAL_FIELDS,
  HAQOOQ_UL_IBAAD_FIELDS,
  QURAN_TOGGLE_FIELDS,
  LEGACY_HIFZ_TOGGLE_FIELDS,
  TAJWEED_FIELDS,
  HIFZ_CUTOVER_DATE,
  JUMMA_SURAH_FIELDS,
  JUMMA_AIMAAL_FIELDS,
  isFieldPresent,
  isLegacyEntry,
  isFriday,
} from "./config.js";

// A field with no data at all (e.g. a historical row from before it existed) scores 0,
// not the "missed" penalty - only an explicit 0/false counts as missed.
function sumFields(entry, fields, breakdown, pointsFor) {
  let subtotal = 0;
  for (const field of fields) {
    const raw = entry[field];
    const points = isFieldPresent(raw) ? pointsFor(raw, field) : 0;
    breakdown[field] = points;
    subtotal += points;
  }
  return subtotal;
}

// Pure function: same entry + config always produces the same score.
// No hardcoded point values here - they all come from config. categoryTotals
// groups the per-field breakdown into the sections shown on the entry screen,
// so a "Scores" sheet can chart contribution-by-category over time.
export function calculateDailyScore(entry, config) {
  const breakdown = {};
  const categoryTotals = {};
  const legacy = isLegacyEntry(entry.date);
  const prayerTiers = legacy ? config.legacyPrayerTiers : config.prayerTiers;

  categoryTotals.prayers = sumFields(
    entry,
    PRAYERS.map((p) => `${p}_tier`),
    breakdown,
    (tier) => prayerTiers[tier] ?? 0
  );

  let sunnatPoints = 0;
  if (isFieldPresent(entry.sunnat_count)) {
    const done = entry.sunnat_count;
    const missed = config.sunnat.totalCount - done;
    sunnatPoints = done * config.sunnat.donePointsPerUnit + missed * config.sunnat.missedPointsPerUnit;
  }
  breakdown.sunnat_count = sunnatPoints;
  categoryTotals.prayers += sunnatPoints;

  let quranPoints = 0;
  if (isFieldPresent(entry.quran_pages)) {
    const pages = entry.quran_pages;
    if (pages === 0) {
      quranPoints = config.quran.zeroPagesPoints;
    } else if (pages >= config.quran.fullPages) {
      quranPoints = config.quran.fullPagesPoints;
      if (pages > config.quran.fullPages) {
        quranPoints += config.quran.perExtraPagePoints * (pages - config.quran.fullPages);
      }
    }
  }
  breakdown.quran_pages = quranPoints;

  // Hifz: old fields before HIFZ_CUTOVER_DATE, new ones from it (undated = new).
  const hifzLegacy = typeof entry.date === "string" && entry.date !== "" && entry.date < HIFZ_CUTOVER_DATE;
  let ayaatPoints = 0;
  if (hifzLegacy && isFieldPresent(entry.ayaat_memorized)) {
    const ayaat = entry.ayaat_memorized;
    ayaatPoints = ayaat === 0 ? config.ayaatMemorized.zeroAyaatPoints : ayaat * config.ayaatMemorized.perAyatPoints;
  }
  breakdown.ayaat_memorized = ayaatPoints;

  const quranToggles = sumFields(
    entry, hifzLegacy ? QURAN_TOGGLE_FIELDS.concat(LEGACY_HIFZ_TOGGLE_FIELDS) : QURAN_TOGGLE_FIELDS, breakdown,
    (done) => (done ? config.quranToggles.donePoints : config.quranToggles.missedPoints)
  );

  let hifzPoints = 0;
  if (!hifzLegacy) {
    hifzPoints += sumFields(entry, ["sabaq_lines"], breakdown, (lines) => (lines === 0
      ? config.sabaqLines.zeroLinesPoints : lines * config.sabaqLines.perLinePoints));
    hifzPoints += sumFields(entry, ["revision_pages"], breakdown, (pages) => (pages === 0
      ? config.revisionPages.zeroPagesPoints : pages * config.revisionPages.perPagePoints));
    hifzPoints += sumFields(entry, TAJWEED_FIELDS, breakdown,
      (done) => (done ? config.tajweed.donePoints : config.tajweed.missedPoints));
  }

  categoryTotals.quran = quranPoints + ayaatPoints + quranToggles + hifzPoints;

  categoryTotals.azkhar_counts = sumFields(
    entry, AZKHAR_COUNT_FIELDS, breakdown,
    (count) => count * config.azkharCount.perCountPoints + config.azkharCount.offset
  );

  categoryTotals.tasbeehat = sumFields(
    entry, TASBEEHAT_SESSION_FIELDS, breakdown,
    (done) => (done ? config.tasbeehatSession.donePoints : config.tasbeehatSession.missedPoints)
  );

  categoryTotals.surahs = sumFields(
    entry, SURAH_FIELDS, breakdown,
    (done) => (done ? config.surah.donePoints : config.surah.missedPoints)
  );

  categoryTotals.nawafil = sumFields(
    entry, NAWAFIL_FIELDS, breakdown,
    (done) => (done ? config.nawafil.donePoints : config.nawafil.missedPoints)
  );

  categoryTotals.zikr = sumFields(
    entry, legacy ? ZIKR_FIELDS.concat(LEGACY_ZIKR_FIELDS) : ZIKR_FIELDS, breakdown,
    (done) => (done ? config.zikr.donePoints : config.zikr.missedPoints)
  );

  categoryTotals.hifazat = sumFields(
    entry, HIFAZAT_FIELDS, breakdown,
    (done) => (done ? config.hifazat.donePoints : config.hifazat.missedPoints)
  );

  categoryTotals.sleep_azkhar = sumFields(
    entry, SLEEP_AZKHAR_FIELDS, breakdown,
    (done) => (done ? config.sleepAzkhar.donePoints : config.sleepAzkhar.missedPoints)
  );

  categoryTotals.masnoon_aimaal = sumFields(
    entry, MASNOON_AIMAAL_FIELDS, breakdown,
    (done) => (done ? config.masnoonAimaal.donePoints : config.masnoonAimaal.missedPoints)
  );

  categoryTotals.haqooq_ul_ibaad = sumFields(
    entry, HAQOOQ_UL_IBAAD_FIELDS, breakdown,
    (done, field) => (done ? config.haqooqUlIbaad.donePoints
      : config.haqooqUlIbaad.missedPenalty?.[field] ?? config.haqooqUlIbaad.missedPoints)
  );

  // Jumma counts on Fridays only; any other day it's 0 whatever is ticked.
  categoryTotals.jumma = 0;
  if (isFriday(entry.date)) {
    categoryTotals.jumma = sumFields(
      entry, JUMMA_SURAH_FIELDS, breakdown,
      (done) => (done ? config.surah.donePoints : config.surah.missedPoints)
    ) + sumFields(
      entry, JUMMA_AIMAAL_FIELDS, breakdown,
      (done) => (done ? config.masnoonAimaal.donePoints : config.masnoonAimaal.missedPoints)
    );
  }

  const total = Object.values(categoryTotals).reduce((sum, n) => sum + n, 0);

  return { total, breakdown, categoryTotals };
}
