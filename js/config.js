// Mirrors the Score_Config sheet: every point value and field default lives here,
// so rule changes (Nadeem: "more items will be added later") mean editing this file only.

// Rule changes that would REINTERPRET already-stored values (not just add new fields)
// only apply from this date on. The prayer tier scale went from 9 options to 5 here, and
// stored codes 4-9 meant different things before - so an entry dated earlier is always
// scored/rendered under the old rules (legacyPrayerTiers, LEGACY_ZIKR_FIELDS), even if
// it's re-synced or backfilled later. Entries with no date (tests) use the current rules.
export const SCHEMA_CUTOVER_DATE = "2026-12-01";

export function isLegacyEntry(date) {
  return typeof date === "string" && date !== "" && date < SCHEMA_CUTOVER_DATE;
}

// Hifz restarted from zero with tajweed on this date (Nadeem, 2026-12-08). From here on
// Sabaq is logged in lines + a revision-pages counter + 2 tajweed toggles; the old
// "Ayaat Memorized" counter and "Hifz Revision" toggle only show and score before it.
export const HIFZ_CUTOVER_DATE = "2026-12-08";

// `before: date` = field only exists for entries dated earlier; `from: date` = only from
// that date on. Undated entries (tests) count as current, like isLegacyEntry.
export function isFieldInEffect(field, date) {
  const dated = typeof date === "string" && date !== "";
  if (field.before && (!dated || date >= field.before)) return false;
  if (field.from && dated && date < field.from) return false;
  return true;
}

// Quran position tracking (js/quran.js) from this date: the day's pages come from the last
// page finished (+ random reading) instead of being typed. Mushaf: 15-line Pakistani print,
// Al-Fatiha on page 2, last page 611 (same as apps-script/Quran.gs).
export const QURAN_POSITION_CUTOVER = "2026-12-11";
export const QURAN_FIRST_PAGE = 2;
export const QURAN_LAST_PAGE = 611;
// Last page finished at the end of this date, from Daily_Log: 213 before 7 Dec, then
// 14 + 15 + 31 + 9 pages on 7-10 Dec. Days after it walk forward from here.
export const QURAN_ANCHOR = { date: "2026-12-10", lastPage: 282 };

// `computed: true` = always worked out by the app, shown read-only; `computedFrom: date` =
// typed in before that date, computed from it on (e.g. quran_pages).
export function isComputedField(field, date) {
  if (field.computed) return true;
  if (!field.computedFrom) return false;
  return !(typeof date === "string" && date !== "" && date < field.computedFrom);
}

// Fields marked `fridayOnly` (the Jumma group) only score - and only show in the form - on
// Fridays. Entries with no date (tests) count as non-Friday.
export function isFriday(date) {
  if (typeof date !== "string" || date === "") return false;
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 5;
}

// Chilla counter for the WhatsApp report (see js/chilla.js). Anchor = the count at the end
// of this date, as Nadeem gave it: "today (2026-12-04) is Chilla 6, Day 25" -> Dec 1-3
// were clean, so Dec 3 ended on day 24 and a clean Dec 4 makes 25.
export const CHILLA_ANCHOR = { date: "2026-12-03", chilla: 6, day: 24 };
export const CHILLA_LENGTH = 40;
// Missing any of these (morning or evening) resets the chilla day to 0.
export const CHILLA_TASBEEHAT_FIELDS = [
  "istighfar_am", "istighfar_pm",
  "durood_am", "durood_pm",
  "kalima3_am", "kalima3_pm",
  "kalima1_am", "kalima1_pm",
];

// Display labels for the prayer tier dropdown (and the Daily_Report sheet).
export const PRAYER_TIER_LABELS = {
  1: "1 - Qaza",
  2: "2 - Offered Alone",
  3: "3 - Jamaat",
  4: "4 - Aqamat",
  5: "5 - Imamat",
};

// Shown for dates before SCHEMA_CUTOVER_DATE, so old days display under the scale they
// were recorded with.
export const LEGACY_PRAYER_TIER_LABELS = {
  1: "1 - Qaza",
  2: "2 - Missed jamaat",
  3: "3 - Jamaat only",
  4: "4 - Jamaat + 1/3",
  5: "5 - Jamaat + 2/3",
  6: "6 - Full Jamaat (3/3)",
  7: "7 - Imamat + 1/3",
  8: "8 - Imamat + 2/3",
  9: "9 - Full Imamat (3/3)",
};

// Virtue (sawab) values, separate from SCORE_CONFIG's motivational point scale.
// Virtue and sin are summed as two SEPARATE totals, never netted against each other -
// see js/virtue.js. Only prayer tier 1 (Qaza) and Hifazat "not protected" carry a sin
// value; everything else is 0 when missed (no sin tracked, just no reward).
export const VIRTUE_CONFIG = {
  // 1-3 keep the same meaning and values as the legacy scale. 4/5 are TBD - Nadeem
  // hasn't supplied values for Aqamat/Imamat on the new scale; floored at the Jamaat
  // value since both are still prayed in jamaat (never invent a higher number).
  prayerTiers: {
    1: -100000,               // Qaza (sin)
    2: 700,                   // Offered alone
    3: 700 * 27,              // Jamaat
    4: 700 * 27,              // Aqamat - TBD
    5: 700 * 27,              // Imamat - TBD
  },
  // Entries dated before SCHEMA_CUTOVER_DATE only.
  legacyPrayerTiers: {
    1: -100000,               // Qaza (sin)
    2: 700,                   // missed jamaat (prayed alone)
    3: 700 * 27,              // Jamaat only
    4: 700 * 27 * 70,         // Jamaat + 1/3
    5: 700 * 27 * 70 * 70,    // Jamaat + 2/3
    6: 700 * 27 * 70 * 70 * 70, // Full Jamaat (3/3)
    7: 7000 * 27 * 70,        // Imamat + 1/3
    8: 7000 * 27 * 70 * 70,   // Imamat + 2/3
    9: 7000 * 27 * 70 * 70 * 70, // Full Imamat (3/3)
  },
  quranPerPage: 525 * 10, // ~525 letters/page assumed, 10 reward per letter
  azkharCount: {
    tasbeeh_fatima_count: 1000,
    surah_duha_count: 6000,
    ya_latif_count: 500,
    muawwidhatain_count: 2900,
    dua_after_namaz_count: 0, // can't be measured, per Nadeem
    allahuma_afini_count: 0, // TBD - ask Nadeem for a virtue value, same as surah_muzammil
    miswak_before_namaz_count: 0, // TBD
    takbeer_e_ula_count: 0, // TBD
    saf_e_awwal_count: 0, // TBD
    azaan_response_count: 0, // TBD
  },
  tasbeehatSession: {
    istighfar_am: 10000, istighfar_pm: 10000,
    durood_am: 10000, durood_pm: 10000,
    kalima3_am: 10000, kalima3_pm: 10000,
    kalima1_am: 10000, kalima1_pm: 10000,
    la_hawla_am: 10000, la_hawla_pm: 10000,
    subhanallah_am: 10000, subhanallah_pm: 10000,
    // Moved here from EXTRA_FIELDS 2026-11-30 (were zero-score/virtue counters before) -
    // same flat 10000 as every other tasbeehatSession item, per the category-wide
    // convention Nadeem supplied in VIRTUE_VALUES_TEMPLATE.md (not a per-dua figure).
    allahu_latif_am: 10000, allahu_latif_pm: 10000,
    rabbi_adkhilni_am: 10000, rabbi_adkhilni_pm: 10000,
    // manzil_am/manzil_pm deliberately absent -> 0 virtue via virtue.js's `?? 0`. Manzil
    // carried explicit zero virtue when it lived in Zikr (Nadeem's call), and moving it to
    // Tasbeehat (2026-12-01) didn't change that.
  },
  surah: {
    surah_yaseen: 3620 * 10,
    surah_waqiah: 1900 * 10,
    surah_mulk: 1665 * 10,
    surah_sajdah: 1860 * 10,
  },
  nawafil: {
    tahajjud: 200,
    ishraq: 100,
    chasht: 100,
    awabin: 100,
  },
  zikr: {
    zikr_subah: 50,
    zikr_shaam: 50,
    zikr_bil_jahr: 100,
    munajat_faqeer: 50,
  },
  // "done" here means protected: 0 (no separate reward for protecting, just no sin).
  // Not protected uses this value as a sin amount.
  hifazat: {
    hifazat_tongue: -50000,
    hifazat_ears: -50000,
    hifazat_eyes: -100000,
  },
  // New category 2026-11-30. All TBD/0 until Nadeem supplies real virtue values - same
  // rule as surah_muzammil/allahuma_afini_count: never fabricate a hadith-based number.
  sleepAzkhar: {
    tasbeeh_fatima_sleep: 0,
    baqarah_last_2_ayat: 0,
    ayat_kursi_muawwidhatain_sleep: 0,
    dua_sleep_hadith: 0,
    dua_sleep_masnoon: 0,
    wudu_before_sleep: 0,
    tawbah_before_sleep: 0,
    muhasaba_before_sleep: 0, // TBD
  },
  // New category 2026-11-30. Same "TBD/0" treatment as sleepAzkhar above.
  masnoonAimaal: {
    miswak: 0,
    perfume: 0,
    comb: 0,
    kohl_surma: 0,
    oiling_hair: 0,
    sunnah_table_manners: 0,
    spreading_salaam: 0,
  },
  // New category 2026-12-03. Same "TBD/0" treatment as masnoonAimaal above.
  haqooqUlIbaad: {
    entering_home_happily: 0,
    express_love: 0,
    soft_touch: 0,
    quality_time: 0,
    no_taunt_anger: 0,
    dress_beautifully: 0,
    ask_routine: 0,
    birr_ul_walidain: 0,
    help_house_chores: 0,
    time_with_kids: 0,
    forgive_mistakes: 0,
    dua_spouse_children: 0,
    daily_sadaqah: 0,
  },
  // New category 2026-12-04, all TBD/0.
  jumma: {
    surah_kahf: 0,
    surah_dukhan: 0,
    jumma_ghusl: 0,
    jumma_nail_cut: 0,
    jumma_cleaning: 0,
    jumma_perfume: 0,
    jumma_early_khutba: 0,
  },
};

export const SCORE_CONFIG = {
  // 5-option scale from 2026-12-01 (Nadeem simplified it from 9 to make entry quicker).
  prayerTiers: {
    1: -20, // Qaza
    2: -15, // Offered alone
    3: 10,  // Jamaat (default)
    4: 15,  // Aqamat
    5: 20,  // Imamat
  },
  // Entries dated before SCHEMA_CUTOVER_DATE only - codes 4-9 meant different things.
  legacyPrayerTiers: {
    1: -20, // Qaza
    2: -15, // missed jamaat
    3: 7,   // Jamaat only (default)
    4: 9,   // Jamaat + 1/3
    5: 12,  // Jamaat + 2/3
    6: 15,  // Full Jamaat (3/3)
    7: 18,  // Imamat + 1/3
    8: 21,  // Imamat + 2/3
    9: 25,  // Full Imamat (3/3)
  },
  quran: {
    fullPages: 5,
    fullPagesPoints: 15,
    zeroPagesPoints: -15,
    perExtraPagePoints: 5,
  },
  // Ayaat memorized (Hifz): every ayat is worth the same +3, no threshold/bonus
  // structure like quran.pages above - except 0 ayaat is an explicit -15, not just 0.
  ayaatMemorized: {
    perAyatPoints: 3,
    zeroAyaatPoints: -15,
  },
  // Hifz revision + Tafseer/Translation toggles (2026-12-03). Quran had no toggles to
  // copy, so they use the Surahs scale (+5 done / -2 missed) - the closest Quran item.
  quranToggles: {
    donePoints: 5,
    missedPoints: -2,
  },
  // From HIFZ_CUTOVER_DATE (Nadeem's numbers, 2026-12-08): Sabaq lines replace ayaat with
  // the same +3 / -15; revision pages +2 each, -5 for a day with none; the tajweed toggles
  // +5 done / 0 missed.
  sabaqLines: {
    perLinePoints: 3,
    zeroLinesPoints: -15,
  },
  revisionPages: {
    perPagePoints: 2,
    zeroPagesPoints: -5,
  },
  tajweed: {
    donePoints: 5,
    missedPoints: 0,
  },
  // 12 Sunnat as a single 0-12 count, not 12 separate toggles. Each offered = +2, each
  // missed = -6 (asymmetric, same spirit as the prayer tiers' reward/penalty split).
  sunnat: {
    totalCount: 12,
    donePointsPerUnit: 2,
    missedPointsPerUnit: -6,
  },
  azkharCount: {
    perCountPoints: 3,
    offset: -5,
    min: 0,
    max: 5,
  },
  tasbeehatSession: {
    donePoints: 2.5,
    missedPoints: -2.5,
  },
  surah: {
    donePoints: 5,
    missedPoints: -2,
  },
  nawafil: {
    donePoints: 5,
    missedPoints: -2,
  },
  zikr: {
    donePoints: 5,
    missedPoints: -2,
  },
  hifazat: {
    donePoints: 10,
    missedPoints: -10,
  },
  // New categories 2026-11-30 - same supererogatory-Sunnah scale as surah/nawafil/zikr
  // above (these aren't obligatory, same spirit), not a new number invented from scratch.
  sleepAzkhar: {
    donePoints: 5,
    missedPoints: -2,
  },
  // Nadeem: +5 for doing it, 0 if missed - no penalty for now (unlike its siblings
  // above). Deliberately asymmetric with sleepAzkhar/nawafil/zikr/surah.
  masnoonAimaal: {
    donePoints: 5,
    missedPoints: 0,
  },
  // Nadeem 2026-12-03: every item +5 done, 0 missed - except the ones in
  // missedPenalty, which cost -10 when missed.
  haqooqUlIbaad: {
    donePoints: 5,
    missedPoints: 0,
    missedPenalty: {
      birr_ul_walidain: -10,
      no_taunt_anger: -10,
    },
  },
};

export const PRAYERS = ["fajr", "zuhr", "asr", "maghrib", "isha"];

export const AZKHAR_COUNT_FIELDS = [
  "tasbeeh_fatima_count",
  "surah_duha_count",
  "ya_latif_count",
  "muawwidhatain_count",
  "dua_after_namaz_count",
  "allahuma_afini_count",
  "miswak_before_namaz_count",
  "takbeer_e_ula_count",
  "saf_e_awwal_count",
  "azaan_response_count",
];

export const TASBEEHAT_SESSION_FIELDS = [
  "istighfar_am", "istighfar_pm",
  "durood_am", "durood_pm",
  "kalima3_am", "kalima3_pm",
  "kalima1_am", "kalima1_pm",
  "la_hawla_am", "la_hawla_pm",
  "subhanallah_am", "subhanallah_pm",
  "allahu_latif_am", "allahu_latif_pm",
  "rabbi_adkhilni_am", "rabbi_adkhilni_pm",
  "manzil_am", "manzil_pm",
];

export const SURAH_FIELDS = ["surah_yaseen", "surah_waqiah", "surah_mulk", "surah_sajdah", "surah_muzammil"];

// Jumma category (Fridays only). The two surahs score like SURAH_FIELDS (+5/-2), the rest
// like Masnoon Aimaal (+5/0) - Nadeem's rule 2026-12-04. One Scores column: "jumma".
export const JUMMA_SURAH_FIELDS = ["surah_kahf", "surah_dukhan"];
export const JUMMA_AIMAAL_FIELDS = [
  "jumma_ghusl", "jumma_nail_cut", "jumma_cleaning", "jumma_perfume", "jumma_early_khutba",
];

export const QURAN_TOGGLE_FIELDS = ["tafseer_translation"];
// Before HIFZ_CUTOVER_DATE only (same +5/-2 as QURAN_TOGGLE_FIELDS).
export const LEGACY_HIFZ_TOGGLE_FIELDS = ["hifz_revision"];
export const TAJWEED_FIELDS = ["listened_qari", "recited_teacher"];

export const NAWAFIL_FIELDS = [
  "tahajjud", "ishraq", "chasht", "awabin",
  "salat_tasbeeh", "tahiyyatul_wudu", "tahiyyatul_masjid",
  "nafil_multiple_niyat",
];

export const ZIKR_FIELDS = ["zikr_subah", "zikr_shaam", "zikr_bil_jahr", "munajat_faqeer"];

// Manzil moved to Tasbeehat (manzil_am/manzil_pm) on SCHEMA_CUTOVER_DATE. The old single
// `manzil` field still scores under Zikr for entries dated before that, so historical
// days keep their original score if re-synced or backfilled - and is ignored after it.
export const LEGACY_ZIKR_FIELDS = ["manzil"];

export const HIFAZAT_FIELDS = ["hifazat_tongue", "hifazat_ears", "hifazat_eyes", "hifazat_heart", "hifazat_time"];

export const SLEEP_AZKHAR_FIELDS = [
  "tasbeeh_fatima_sleep",
  "baqarah_last_2_ayat",
  "ayat_kursi_muawwidhatain_sleep",
  "dua_sleep_hadith",
  "dua_sleep_masnoon",
  "wudu_before_sleep",
  "tawbah_before_sleep",
  "muhasaba_before_sleep",
];

export const MASNOON_AIMAAL_FIELDS = [
  "miswak", "perfume", "comb",
  "kohl_surma", "oiling_hair", "sunnah_table_manners", "spreading_salaam",
];

// Rights of family/people at home - a good home environment and relationships.
export const HAQOOQ_UL_IBAAD_FIELDS = [
  "entering_home_happily", "express_love", "soft_touch", "quality_time",
  "no_taunt_anger", "dress_beautifully", "ask_routine",
  "birr_ul_walidain", "help_house_chores",
  "time_with_kids", "forgive_mistakes", "dua_spouse_children", "daily_sadaqah",
];

// Drives form rendering and default values. Each entry: key, label, control type, default.
// Labels can be renamed freely; keys can't (they are Daily_Log column names).
// `stepper: true` shows +/- buttons for a "number" field instead of a typed box.
export const FIELD_SCHEMA = [
  { group: "Prayers", key: "fajr_tier", label: "Fajr", type: "tier", default: 3 },
  { group: "Prayers", key: "zuhr_tier", label: "Zuhr", type: "tier", default: 3 },
  { group: "Prayers", key: "asr_tier", label: "Asr", type: "tier", default: 3 },
  { group: "Prayers", key: "maghrib_tier", label: "Maghrib", type: "tier", default: 3 },
  { group: "Prayers", key: "isha_tier", label: "Isha", type: "tier", default: 3 },
  { group: "Prayers", key: "sunnat_count", label: "12 Sunnat", type: "count", default: 12, min: 0, max: 12 },

  // From QURAN_POSITION_CUTOVER: manzil position + random reading, total computed (js/quran.js).
  { group: "Quran", key: "quran_start_page", label: "Manzil - continuing after page", type: "number", default: null, min: 1, max: QURAN_LAST_PAGE, from: QURAN_POSITION_CUTOVER },
  { group: "Quran", key: "quran_last_page", label: "Manzil - last page finished", type: "int", default: null, quranPage: true, from: QURAN_POSITION_CUTOVER },
  { group: "Quran", key: "quran_manzil_pages", label: "Manzil pages today", type: "int", default: null, computed: true, from: QURAN_POSITION_CUTOVER },
  { group: "Quran", key: "quran_extra_pages", label: "Other pages (random reading)", type: "int", default: null, min: 0, from: QURAN_POSITION_CUTOVER },
  // Typed in before the cutover; from it = manzil + other pages. Scoring/WhatsApp use this.
  { group: "Quran", key: "quran_pages", label: "Quran pages read (total)", type: "int", default: 5, min: 0, computedFrom: QURAN_POSITION_CUTOVER },
  { group: "Quran", key: "ayaat_memorized", label: "Ayaat Memorized (Hifz)", type: "int", default: 0, min: 0, before: HIFZ_CUTOVER_DATE },
  { group: "Quran", key: "hifz_revision", label: "Hifz Revision (Muraja'ah)", type: "bool", default: 0, before: HIFZ_CUTOVER_DATE },
  // Hifz from HIFZ_CUTOVER_DATE - the "Hifz" sheet tab (apps-script/Hifz.gs) turns these
  // into position, Sabqi and Manzil.
  { group: "Quran", key: "sabaq_lines", label: "Sabaq - New Lines Memorized", type: "int", default: 0, min: 0, from: HIFZ_CUTOVER_DATE },
  { group: "Quran", key: "revision_pages", label: "Revision Pages (Sabqi + Manzil)", type: "int", default: 0, min: 0, from: HIFZ_CUTOVER_DATE },
  { group: "Quran", key: "listened_qari", label: "Listened to Qari Before Sabaq", type: "bool", default: 0, from: HIFZ_CUTOVER_DATE },
  { group: "Quran", key: "recited_teacher", label: "Recited Sabaq to Teacher", type: "bool", default: 0, from: HIFZ_CUTOVER_DATE },
  { group: "Quran", key: "tafseer_translation", label: "Tafseer / Translation", type: "bool", default: 0 },

  { group: "Namaz Azkhar (counts, 0-5)", key: "tasbeeh_fatima_count", label: "Tasbeeh Fatima", type: "count", default: 5, min: 0, max: 5 },
  { group: "Namaz Azkhar (counts, 0-5)", key: "surah_duha_count", label: "Surah Duha", type: "count", default: 5, min: 0, max: 5 },
  { group: "Namaz Azkhar (counts, 0-5)", key: "ya_latif_count", label: "Ya Latif", type: "count", default: 5, min: 0, max: 5 },
  { group: "Namaz Azkhar (counts, 0-5)", key: "muawwidhatain_count", label: "Muawwidhatain", type: "count", default: 5, min: 0, max: 5 },
  { group: "Namaz Azkhar (counts, 0-5)", key: "dua_after_namaz_count", label: "Dua After Namaz", type: "count", default: 5, min: 0, max: 5 },
  { group: "Namaz Azkhar (counts, 0-5)", key: "allahuma_afini_count", label: "Allahumma 'Afini", type: "count", default: 5, min: 0, max: 5 },
  { group: "Namaz Azkhar (counts, 0-5)", key: "miswak_before_namaz_count", label: "Miswak Before Namaz", type: "count", default: 5, min: 0, max: 5 },
  { group: "Namaz Azkhar (counts, 0-5)", key: "takbeer_e_ula_count", label: "Takbeer-e-Ula", type: "count", default: 5, min: 0, max: 5 },
  { group: "Namaz Azkhar (counts, 0-5)", key: "saf_e_awwal_count", label: "Saf-e-Awwal", type: "count", default: 5, min: 0, max: 5 },
  { group: "Namaz Azkhar (counts, 0-5)", key: "azaan_response_count", label: "Answer Azaan + Dua After", type: "count", default: 5, min: 0, max: 5 },

  { group: "Morning Tasbeehat", key: "subhanallah_am", label: "Subhanallahi wa Bihamdihi", type: "bool", default: 0 },
  { group: "Morning Tasbeehat", key: "la_hawla_am", label: "La Hawla Wala Quwwata", type: "bool", default: 0 },
  { group: "Morning Tasbeehat", key: "allahu_latif_am", label: "Allahu Latifun Bi'ibadihi (70x)", type: "bool", default: 0 },
  { group: "Morning Tasbeehat", key: "kalima3_am", label: "3rd Kalima", type: "bool", default: 0 },
  { group: "Morning Tasbeehat", key: "kalima1_am", label: "1st Kalima", type: "bool", default: 0 },
  { group: "Morning Tasbeehat", key: "istighfar_am", label: "Istighfar", type: "bool", default: 0 },
  { group: "Morning Tasbeehat", key: "durood_am", label: "Durood Shareef", type: "bool", default: 0 },
  { group: "Morning Tasbeehat", key: "rabbi_adkhilni_am", label: "Rabbi Adkhilni Mudkhala (21x)", type: "bool", default: 0 },
  { group: "Morning Tasbeehat", key: "manzil_am", label: "Manzil", type: "bool", default: 0 },

  { group: "Evening Tasbeehat", key: "subhanallah_pm", label: "Subhanallahi wa Bihamdihi", type: "bool", default: 0 },
  { group: "Evening Tasbeehat", key: "la_hawla_pm", label: "La Hawla Wala Quwwata", type: "bool", default: 0 },
  { group: "Evening Tasbeehat", key: "allahu_latif_pm", label: "Allahu Latifun Bi'ibadihi (70x)", type: "bool", default: 0 },
  { group: "Evening Tasbeehat", key: "kalima3_pm", label: "3rd Kalima", type: "bool", default: 0 },
  { group: "Evening Tasbeehat", key: "kalima1_pm", label: "1st Kalima", type: "bool", default: 0 },
  { group: "Evening Tasbeehat", key: "istighfar_pm", label: "Istighfar", type: "bool", default: 0 },
  { group: "Evening Tasbeehat", key: "durood_pm", label: "Durood Shareef", type: "bool", default: 0 },
  { group: "Evening Tasbeehat", key: "rabbi_adkhilni_pm", label: "Rabbi Adkhilni Mudkhala (21x)", type: "bool", default: 0 },
  { group: "Evening Tasbeehat", key: "manzil_pm", label: "Manzil", type: "bool", default: 0 },

  { group: "Surahs", key: "surah_yaseen", label: "Surah Yaseen", type: "bool", default: 0 },
  { group: "Surahs", key: "surah_waqiah", label: "Surah Waqiah", type: "bool", default: 0 },
  { group: "Surahs", key: "surah_mulk", label: "Surah Mulk", type: "bool", default: 0 },
  { group: "Surahs", key: "surah_sajdah", label: "Surah Sajdah", type: "bool", default: 0 },
  { group: "Surahs", key: "surah_muzammil", label: "Surah Muzammil", type: "bool", default: 0 },

  { group: "Nawafil", key: "tahajjud", label: "Tahajjud", type: "bool", default: 0 },
  { group: "Nawafil", key: "ishraq", label: "Ishraq", type: "bool", default: 0 },
  { group: "Nawafil", key: "chasht", label: "Chasht", type: "bool", default: 0 },
  { group: "Nawafil", key: "awabin", label: "Awabin", type: "bool", default: 0 },
  { group: "Nawafil", key: "tahiyyatul_wudu", label: "Tahiyyatul Wudu", type: "bool", default: 0 },
  { group: "Nawafil", key: "tahiyyatul_masjid", label: "Tahiyyatul Masjid", type: "bool", default: 0 },
  { group: "Nawafil", key: "nafil_multiple_niyat", label: "2 Nafil with Multiple Niyat", type: "bool", default: 0 },
  { group: "Nawafil", key: "salat_tasbeeh", label: "Salat-ul-Tasbeeh", type: "bool", default: 0 },

  { group: "Zikr", key: "zikr_subah", label: "Zikr Subah", type: "bool", default: 0 },
  { group: "Zikr", key: "zikr_shaam", label: "Zikr Shaam", type: "bool", default: 0 },
  { group: "Zikr", key: "zikr_bil_jahr", label: "Zikr Bil Jahr", type: "bool", default: 0 },
  { group: "Zikr", key: "munajat_faqeer", label: "Munajat Faqeer", type: "bool", default: 0 },

  { group: "Hifazat", key: "hifazat_tongue", label: "Tongue", type: "bool", default: 1 },
  { group: "Hifazat", key: "hifazat_ears", label: "Ears", type: "bool", default: 1 },
  { group: "Hifazat", key: "hifazat_eyes", label: "Eyes", type: "bool", default: 1 },
  { group: "Hifazat", key: "hifazat_heart", label: "Heart (no envy/grudge/suspicion)", type: "bool", default: 1 },
  { group: "Hifazat", key: "hifazat_time", label: "Time (no wasted screen time)", type: "bool", default: 1 },

  // Extra azkhar with no score/virtue impact at all (see EXTRA_FIELDS below) - tracked
  // for the record only, missing them carries no penalty of any kind.
  { group: "Extra Azkhar (no score/virtue)", key: "ya_wahhab", label: "Ya Wahhab", type: "bool", default: 0 },
  { group: "Extra Azkhar (no score/virtue)", key: "asma_ul_husna", label: "Asma-ul-Husna", type: "bool", default: 0 },
  { group: "Extra Azkhar (no score/virtue)", key: "nazar_daily_duas", label: "Nazar & Other Daily Duas", type: "bool", default: 0 },
  { group: "Extra Azkhar (no score/virtue)", key: "falillahil_hamd", label: "Falillahil Hamd Rabbi", type: "bool", default: 0 },
  { group: "Extra Azkhar (no score/virtue)", key: "qul_lan_yusibana", label: "Qul Lan Yusibana Illa Ma Kataballahu Lana (9:51)", type: "bool", default: 0 },
  { group: "Extra Azkhar (no score/virtue)", key: "surah_duha_11x", label: "Surah Duha (11x)", type: "bool", default: 0 },
  { group: "Extra Azkhar (no score/virtue)", key: "wa_iz_yarfa_ibrahim", label: "Wa Iz Yarfa Ibrahim (40x)", type: "bool", default: 0 },
  { group: "Extra Azkhar (no score/virtue)", key: "surah_qadr", label: "Surah Qadr (11x)", type: "bool", default: 0 },
  { group: "Extra Azkhar (no score/virtue)", key: "surah_fatir_last_ruku", label: "Surah Fatir (Last Ruku)", type: "bool", default: 0 },
  // One tap = 100 recitations.
  { group: "Extra Azkhar (no score/virtue)", key: "durood_shareef_count", label: "Durood Shareef (count)", type: "int", default: 0, min: 0, step: 100 },
  // Kept last in the group (Nadeem's preference). step 10: each tap logs one full
  // recitation-batch rather than a single unit.
  { group: "Extra Azkhar (no score/virtue)", key: "surah_ikhlas_count", label: "Surah Ikhlas (reads today)", type: "int", default: 0, min: 0, step: 10 },

  // New scored category 2026-11-30 - bedtime adhkar/sunnah, same done/missed treatment
  // as Zikr/Nawafil (see SCORE_CONFIG.sleepAzkhar / VIRTUE_CONFIG.sleepAzkhar).
  { group: "Azkhar Before Sleep", key: "tasbeeh_fatima_sleep", label: "Tasbeeh Fatima (33-33-34)", type: "bool", default: 0 },
  { group: "Azkhar Before Sleep", key: "baqarah_last_2_ayat", label: "Last 2 Ayat of Al-Baqarah", type: "bool", default: 0 },
  { group: "Azkhar Before Sleep", key: "ayat_kursi_muawwidhatain_sleep", label: "Ayat al-Kursi + Mu'awwidhatain", type: "bool", default: 0 },
  { group: "Azkhar Before Sleep", key: "dua_sleep_hadith", label: "Hadith Dua Before Sleep", type: "bool", default: 0 },
  { group: "Azkhar Before Sleep", key: "dua_sleep_masnoon", label: "Masnoon Dua of Sleep", type: "bool", default: 0 },
  { group: "Azkhar Before Sleep", key: "wudu_before_sleep", label: "Wudu Before Sleep", type: "bool", default: 0 },
  { group: "Azkhar Before Sleep", key: "tawbah_before_sleep", label: "Tawbah Before Sleep", type: "bool", default: 0 },
  { group: "Azkhar Before Sleep", key: "muhasaba_before_sleep", label: "Muhasaba + Forgive Everyone", type: "bool", default: 0 },

  // New scored category 2026-11-30 - daily Sunnah grooming/etiquette acts, same
  // done/missed treatment as Nawafil (see SCORE_CONFIG.masnoonAimaal).
  { group: "Masnoon Aimaal", key: "miswak", label: "Miswak", type: "bool", default: 0 },
  { group: "Masnoon Aimaal", key: "perfume", label: "Perfume (Itr)", type: "bool", default: 0 },
  { group: "Masnoon Aimaal", key: "comb", label: "Comb (Kangha)", type: "bool", default: 0 },
  // Added 2026-11-30, same round.
  { group: "Masnoon Aimaal", key: "sunnah_table_manners", label: "Sunnah Table Manners (Bismillah + Right Hand)", type: "bool", default: 0 },
  { group: "Masnoon Aimaal", key: "spreading_salaam", label: "Spreading Salaam", type: "bool", default: 0 },
  { group: "Masnoon Aimaal", key: "oiling_hair", label: "Oiling Hair", type: "bool", default: 0 },
  { group: "Masnoon Aimaal", key: "kohl_surma", label: "Kohl/Surma", type: "bool", default: 0 },

  // New scored category 2026-12-03 - same +5/0 scoring as Masnoon Aimaal.
  { group: "Haqooq-ul-Ibaad", key: "entering_home_happily", label: "Entering Home Happily", type: "bool", default: 0 },
  { group: "Haqooq-ul-Ibaad", key: "express_love", label: "Express Love", type: "bool", default: 0 },
  { group: "Haqooq-ul-Ibaad", key: "soft_touch", label: "Soft Touch", type: "bool", default: 0 },
  { group: "Haqooq-ul-Ibaad", key: "quality_time", label: "Quality Time", type: "bool", default: 0 },
  // Default ON like Hifazat: it's an avoidance item and missing it costs -10, so switch it
  // off on a day it slipped rather than on every good day.
  { group: "Haqooq-ul-Ibaad", key: "no_taunt_anger", label: "No Taunt/Anger", type: "bool", default: 1 },
  { group: "Haqooq-ul-Ibaad", key: "dress_beautifully", label: "Dress Beautifully", type: "bool", default: 0 },
  { group: "Haqooq-ul-Ibaad", key: "ask_routine", label: "Ask About Their Routine", type: "bool", default: 0 },
  { group: "Haqooq-ul-Ibaad", key: "birr_ul_walidain", label: "Birr-ul-Walidain", type: "bool", default: 0 },
  { group: "Haqooq-ul-Ibaad", key: "help_house_chores", label: "Help with House Chores", type: "bool", default: 0 },
  { group: "Haqooq-ul-Ibaad", key: "time_with_kids", label: "Time with Kids", type: "bool", default: 0 },
  { group: "Haqooq-ul-Ibaad", key: "forgive_mistakes", label: "Forgive Mistakes", type: "bool", default: 0 },
  { group: "Haqooq-ul-Ibaad", key: "dua_spouse_children", label: "Dua for Spouse & Children", type: "bool", default: 0 },
  { group: "Haqooq-ul-Ibaad", key: "daily_sadaqah", label: "Daily Sadaqah", type: "bool", default: 0 },

  // Shown and scored on Fridays only (see isFriday). Kahf moved here from Surahs.
  { group: "Jumma Azkhar (Friday)", key: "surah_kahf", label: "Surah Kahf", type: "bool", default: 0, fridayOnly: true },
  { group: "Jumma Azkhar (Friday)", key: "surah_dukhan", label: "Surah Dukhan", type: "bool", default: 0, fridayOnly: true },
  { group: "Jumma Azkhar (Friday)", key: "jumma_ghusl", label: "Ghusl (Bath)", type: "bool", default: 0, fridayOnly: true },
  { group: "Jumma Azkhar (Friday)", key: "jumma_nail_cut", label: "Nail Cut", type: "bool", default: 0, fridayOnly: true },
  { group: "Jumma Azkhar (Friday)", key: "jumma_cleaning", label: "Cleaning", type: "bool", default: 0, fridayOnly: true },
  { group: "Jumma Azkhar (Friday)", key: "jumma_perfume", label: "Perfume", type: "bool", default: 0, fridayOnly: true },
  { group: "Jumma Azkhar (Friday)", key: "jumma_early_khutba", label: "Go Early for Khutba", type: "bool", default: 0, fridayOnly: true },

  // Health (was "Physical Activity" until 2026-12-10) - different domain entirely (not
  // religious practice): no score, no virtue. Order is Nadeem's (2026-12-10). Walk is the
  // old step_count field (same column, history kept); medicines/supplements are toggles.
  { group: "Health", key: "step_count", label: "Walk (steps)", type: "number", default: 0, min: 0 },
  { group: "Health", key: "cycling", label: "Cycling", type: "bool", default: 0 },
  { group: "Health", key: "exercise_by_app", label: "Gym", type: "bool", default: 0 },
  { group: "Health", key: "basic_exercise_atfaal", label: "Basic Exercise", type: "bool", default: 0 },
  { group: "Health", key: "linjardy", label: "Linjardy", type: "bool", default: 0 },
  { group: "Health", key: "rolip", label: "Rolip", type: "bool", default: 0 },
  { group: "Health", key: "qalisum_d", label: "Qalisum D", type: "bool", default: 0 },
  { group: "Health", key: "vitamin", label: "Vitamin", type: "bool", default: 0 },
  { group: "Health", key: "ispaghol", label: "Ispaghol", type: "bool", default: 0 },
  { group: "Health", key: "water_intake", label: "Drinking Water (glasses)", type: "number", default: 0, min: 0, stepper: true },
  { group: "Health", key: "sleep_hours", label: "Sleep Hours", type: "number", default: 0, min: 0, step: 0.5, stepper: true },
];

// Deliberately NOT included in PRAYERS/AZKHAR_COUNT_FIELDS/etc. above - scoring.js and
// virtue.js only iterate those arrays, so anything not listed there contributes 0 to
// both score and virtue, by omission rather than a special case. This array exists
// purely so Code.gs and anyone reading this file knows these fields exist and why
// they're excluded, not because any code loops over it.
export const EXTRA_FIELDS = [
  "ya_wahhab", "falillahil_hamd", "surah_duha_11x", "wa_iz_yarfa_ibrahim",
  "surah_qadr", "surah_fatir_last_ruku", "surah_ikhlas_count",
  // allahu_latif_count/rabbi_adkhilni_count moved out 2026-11-30 - now scored Tasbeehat
  // items (allahu_latif_am/pm, rabbi_adkhilni_am/pm), see TASBEEHAT_SESSION_FIELDS.
  "qul_lan_yusibana", "nazar_daily_duas", "asma_ul_husna", "durood_shareef_count",
];

// Physical health tracking - completely separate domain from religious practice, but
// same "not in any scoring.js/virtue.js array" mechanism: zero score, zero virtue.
export const PHYSICAL_ACTIVITY_FIELDS = [
  "step_count", "basic_exercise_atfaal", "exercise_by_app", "water_intake", "sleep_hours",
  "cycling", "linjardy", "rolip", "qalisum_d", "vitamin", "ispaghol",
];

// Distinguishes "no data for this field" (undefined/null/blank - e.g. a historical row
// backfilled before this field existed) from "explicitly marked not done" (0/false).
// Used by scoring.js/virtue.js so newly-added fields don't retroactively penalize old
// entries that predate them.
export function isFieldPresent(value) {
  return value !== undefined && value !== null && value !== "";
}

export function buildDefaultEntry() {
  const entry = {};
  for (const field of FIELD_SCHEMA) {
    entry[field.key] = field.default;
  }
  return entry;
}
