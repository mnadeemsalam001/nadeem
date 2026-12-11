import { isFieldPresent, isFriday } from "./config.js";

// Builds Nadeem's daily WhatsApp report (Urdu) from one day's entry. Labels, emojis and
// tab spacing mirror the message he already sends by hand. Status is ✅ done / ❌ not done.
// The one exception is Surah Kahf (a Friday recitation): ✅ if done, ❌ if missed on a
// Friday, ➖ on any other day. The chilla/day line comes from js/chilla.js (passed in);
// sleep and wake times stay blank for him to type.

const DONE = "✅";
const MISSED = "❌";
const NOT_DUE = "➖";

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
const kahf = (entry) => (entry.surah_kahf ? DONE : isFriday(entry.date) ? MISSED : NOT_DUE);

function formatDate(date) {
  if (!date) return "";
  const [, month, day] = date.split("-").map(Number);
  return `${day} - ${URDU_MONTHS[month - 1]} `;
}

function quranLine(entry) {
  if (!isFieldPresent(entry.quran_pages)) return "🔹تلاوت (  صفحے)\t\t";
  // From the Quran position cutover: "... صفحے، صفحہ 293 تک" (pages, up to page 293).
  const upTo = isFieldPresent(entry.quran_last_page) ? `، صفحہ ${entry.quran_last_page} تک` : "";
  return `🔹تلاوت ( ${entry.quran_pages} صفحے${upTo})\t\t${entry.quran_pages > 0 ? DONE : MISSED} `;
}

// Each line: [label including its trailing spacing, status for this entry].
const LINES = [
  ["السلام وعلیکم ورحمتہ اللہ وبرکاتہ", blank],
  ["", (entry, chilla) => (chilla ? `\t چلہ-${chilla.chilla}   یوم: ${chilla.day}` : "\t چلہ-   یوم: ")],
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

// chilla: { chilla, day } from chillaFor(), or null to leave that line blank.
export function buildWhatsAppMessage(entry, chilla = null) {
  return LINES.map(([label, status]) => `${label}${status(entry, chilla)}`).join("\n");
}
