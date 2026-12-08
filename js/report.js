import {
  FIELD_SCHEMA, isFieldPresent, isLegacyEntry, isFriday, isFieldInEffect,
  PRAYER_TIER_LABELS, LEGACY_PRAYER_TIER_LABELS,
} from "./config.js";

// One day's column for the Daily_Report sheet: every field the app tracks, grouped by the
// app's own sections, generated from FIELD_SCHEMA so new fields show up automatically.
// Each row carries a stable `key` - Code.gs matches rows by key (hidden column A) and
// re-lays the sheet out when this order changes, so fields can be added mid-section.

const DONE = "✅";
const MISSED = "❌";
const NOT_DUE = "➖"; // Friday-only item on another day

function cellValue(field, entry) {
  const value = entry[field.key];
  if (!isFieldPresent(value) || !isFieldInEffect(field, entry.date)) return "";
  if (field.fridayOnly && !value && !isFriday(entry.date)) return NOT_DUE;
  if (field.type === "bool") return value ? DONE : MISSED;
  if (field.type === "tier") {
    const labels = isLegacyEntry(entry.date) ? LEGACY_PRAYER_TIER_LABELS : PRAYER_TIER_LABELS;
    return `${value >= 3 ? DONE : MISSED} ${labels[value] ?? value}`;
  }
  return value;
}

export function buildDailyReport(entry, totalScore) {
  const rows = [{ key: "total_score", label: "Total Score", value: totalScore ?? "", bold: true }];
  let group = null;
  for (const field of FIELD_SCHEMA) {
    if (field.group !== group) {
      group = field.group;
      rows.push({ key: `group:${group}`, label: group, value: "", header: true });
    }
    const row = { key: field.key, label: field.label, value: cellValue(field, entry) };
    if (field.type === "count") row.heat = { min: field.min ?? 0, max: field.max };
    rows.push(row);
  }
  return rows;
}
