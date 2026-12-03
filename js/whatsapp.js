import { isFieldPresent } from "./config.js";

// Builds Nadeem's daily WhatsApp report (Urdu) from one day's entry. Labels, emojis and
// tab spacing mirror the message he already sends by hand. Status is ✅ done / ❌ not done.
// The one exception is Surah Kahf: not tracked in the app (mostly a Friday recitation), so
// it defaults to ➖ for him to flip. Free-text values the app can't know (chilla/day
// number, sleep and wake times) stay blank.

const DONE = "✅";
const MISSED = "❌";
const KAHF_DEFAULT = "➖";

const URDU_MONTHS = [
  "جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون",
  "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر",
];

function bool(key) {
  return (entry) => (entry[key] ? DONE : MISSED);
}

// Tier 3+ is "with jamaat" on both the current scale (Jamaat/Aqamat/Imamat) and the
// pre-2026-12-01 scale (Jamaat and every Jamaat/Imamat variant); 1-2 are Qaza/alone.
function prayer(key) {
  return (entry) => (entry[key] >= 3 ? DONE : MISSED);
}

function keycap(key) {
  return (entry) => (isFieldPresent(entry[key]) ? `${entry[key]}️⃣` : "");
}

const blank = () => "";
const kahf = () => KAHF_DEFAULT;

function formatDate(date) {
  if (!date) return "";
  const [, month, day] = date.split("-").map(Number);
  return `${day} - ${URDU_MONTHS[month - 1]} `;
}

function quranLine(entry) {
  if (!isFieldPresent(entry.quran_pages)) return "🔹تلاوت (  صفحے)\t\t";
  return `🔹تلاوت ( ${entry.quran_pages} صفحے)\t\t${entry.quran_pages > 0 ? DONE : MISSED} `;
}

// Each line: [label including its trailing spacing, status for this entry].
const LINES = [
  ["السلام وعلیکم ورحمتہ اللہ وبرکاتہ", blank],
  ["\t چلہ-   یوم: ", blank],
  ["تاریخ:\t\t", (entry) => formatDate(entry.date)],
  ["🔸فجر باجماعت\t\t", prayer("fajr_tier")],
  ["🔸ظہر با جماعت\t\t", prayer("zuhr_tier")],
  ["🔸عصر باجماعت\t\t", prayer("asr_tier")],
  ["🔸مغرب باجماعت\t\t", prayer("maghrib_tier")],
  ["🔸 عشاء باجماعت\t\t", prayer("isha_tier")],
  ["🔸تکبیر اولی\t", keycap("takbeer_e_ula_count")],
  ["🔹سورہ يس\t\t", bool("surah_yaseen")],
  ["🔹سورہ واقعہ\t\t", bool("surah_waqiah")],
  ["🔹سورہ ملک\t\t", bool("surah_mulk")],
  ["🔹سورہ السجدة\t\t", bool("surah_sajdah")],
  ["", quranLine],
  ["🔹سورہ الكهف\t\t", kahf],
  ["🔴 ذکر صبح\t\t", bool("zikr_subah")],
  ["🔺 استغفار 300\t\t", bool("istighfar_am")],
  ["🔺درود شریف 300\t\t", bool("durood_am")],
  ["🔺تیسرا کلمہ 300\t\t", bool("kalima3_am")],
  ["🔺پہلا کلمہ 300\t\t", bool("kalima1_am")],
  ["🔴 ذکر شام \t\t", bool("zikr_shaam")],
  ["🔺 استغفار 300\t\t", bool("istighfar_pm")],
  ["🔺درود شریف 300\t\t", bool("durood_pm")],
  ["🔺تیسرا کلمہ 300\t\t", bool("kalima3_pm")],
  ["🔺پہلا کلمہ 300\t\t", bool("kalima1_pm")],
  ["🟩 تہجد\t\t", bool("tahajjud")],
  ["🟩 اشراق\t\t", bool("ishraq")],
  ["🟩 چاشت\t\t", bool("chasht")],
  ["🟩 اوابین\t\t", bool("awabin")],
  ["⚫ دعائیں\t\t", blank],
  ["◼️ تہجد کے بعد دعا\t\t", bool("tahajjud")], // done together with Tahajjud
  ["◼️ مناجات فقیر\t", bool("munajat_faqeer")],
  ["🔺  ذکر بالجہر 12 تسبیحات ", bool("zikr_bil_jahr")],
  ["◼️ زبان کی حفاظت\t\t", bool("hifazat_tongue")],
  ["◼️ کان کی حفاظت\t\t", bool("hifazat_ears")],
  ["◼️ آنکھوں کی حفاظت\t\t", bool("hifazat_eyes")],
  ["🔸مسواک\t\t", bool("miswak")],
  ["🔸 اسماء حسنیٰ ", bool("asma_ul_husna")],
  ["🔸 خوشبو ", bool("perfume")],
  ["🔸 اِخلاق کی دعا ", bool("nazar_daily_duas")], // part of Nazar & Other Daily Duas
  ["🟤 سونے اور جاگنے کا وقت\t", blank],
];

export function buildWhatsAppMessage(entry) {
  return LINES.map(([label, status]) => `${label}${status(entry)}`).join("\n");
}

function count(key) {
  return (entry) => (isFieldPresent(entry[key]) ? entry[key] : "");
}

// Rows of the Daily_Report sheet (items down column A, one column per date), synced with
// every entry so the sheet and the WhatsApp message always agree. Order follows Nadeem's
// own tracking sheet (Miswak right after the prayers). Code.gs writes by POSITION (labels
// repeat - the morning and evening tasbeehat share text), so this list is APPEND-ONLY once
// the sheet has columns: add new rows at the end, never insert or reorder. Relabeling in
// place is safe (column A is rewritten on every sync).
// fillOnly: Surah Kahf isn't tracked in the app - he ticks it in the sheet himself, so a
// resubmit must not overwrite his edit with the ➖ default.
// heat: Code.gs gives the row a green color scale (Takbeer-e-Ula count, 0-5).
// Cells stay empty for a field with no data (old days backfilled from before the field
// existed) instead of showing a misleading ❌.

function ifPresent(key, statusFn) {
  return (entry) => (isFieldPresent(entry[key]) ? statusFn(key)(entry) : "");
}
const rBool = (key) => ifPresent(key, bool);
const rPrayer = (key) => ifPresent(key, prayer);

const REPORT_ROWS = [
  ["🔸فجر باجماعت", rPrayer("fajr_tier")],
  ["🔸ظہر با جماعت", rPrayer("zuhr_tier")],
  ["🔸عصر باجماعت", rPrayer("asr_tier")],
  ["🔸مغرب باجماعت", rPrayer("maghrib_tier")],
  ["🔸 عشاء باجماعت", rPrayer("isha_tier")],
  ["🔸تکبیر اولی", count("takbeer_e_ula_count"), { heat: true }],
  ["🔸مسواک", rBool("miswak")],
  ["🔹سورہ يس", rBool("surah_yaseen")],
  ["🔹سورہ واقعہ", rBool("surah_waqiah")],
  ["🔹سورہ ملک", rBool("surah_mulk")],
  ["🔹سورہ السجدة", rBool("surah_sajdah")],
  ["🔹تلاوت ( 5-8 صفحہ)", ifPresent("quran_pages", () => (entry) => (entry.quran_pages > 0 ? DONE : MISSED))],
  ["🔹سورہ الكهف", kahf, { fillOnly: true }],
  ["🔴 ذکر صبح", rBool("zikr_subah")],
  ["🔺 استغفار 300", rBool("istighfar_am")],
  ["🔺درود شریف 300", rBool("durood_am")],
  ["🔺تیسرا کلمہ 300", rBool("kalima3_am")],
  ["🔺پہلا کلمہ 300", rBool("kalima1_am")],
  ["🔴 ذکر شام", rBool("zikr_shaam")],
  ["🔺 استغفار 300", rBool("istighfar_pm")],
  ["🔺درود شریف 300", rBool("durood_pm")],
  ["🔺تیسرا کلمہ 300", rBool("kalima3_pm")],
  ["🔺پہلا کلمہ 300", rBool("kalima1_pm")],
  ["🟩 تہجد", rBool("tahajjud")],
  ["🟩 اشراق", rBool("ishraq")],
  ["🟩 چاشت", rBool("chasht")],
  ["🟩 اوابین", rBool("awabin")],
  ["◼️ تہجد کے بعد دعا", rBool("tahajjud")],
  ["◼️ مناجات فقیر", rBool("munajat_faqeer")],
  ["🔺 ذکر بالجہر 12 تسبیحات", rBool("zikr_bil_jahr")],
  ["◼️ زبان کی حفاظت", rBool("hifazat_tongue")],
  ["◼️ کان کی حفاظت", rBool("hifazat_ears")],
  ["◼️ آنکھوں کی حفاظت", rBool("hifazat_eyes")],
  ["🔸 اسماء حسنیٰ", rBool("asma_ul_husna")],
  ["🔸 خوشبو", rBool("perfume")],
  ["🔸 اِخلاق کی دعا", rBool("nazar_daily_duas")],
];

export function buildDailyReport(entry) {
  return REPORT_ROWS.map(([label, status, opts]) => ({ label, value: status(entry), ...opts }));
}
