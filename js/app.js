import {
  FIELD_SCHEMA, SCORE_CONFIG, buildDefaultEntry, isLegacyEntry, isFriday, isFieldInEffect,
  PRAYER_TIER_LABELS, LEGACY_PRAYER_TIER_LABELS,
} from "./config.js";
import { calculateDailyScore } from "./scoring.js";
import { getEntry, saveEntry, getAllEntries } from "./db.js";
import { trySyncAll, requestBackgroundSync } from "./sync.js";
import { buildWhatsAppMessage } from "./whatsapp.js";
import { chillaFor } from "./chilla.js";


const datePicker = document.getElementById("date-picker");
const app = document.getElementById("app");
const submitBtn = document.getElementById("submit-btn");
const whatsappBtn = document.getElementById("whatsapp-btn");
const statusLine = document.getElementById("status-line");

let currentEntry = null;

function todayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
}

function fieldRow(field, value, onChange, tierLabels) {
  const row = document.createElement("div");
  row.className = "field-row";

  const label = document.createElement("span");
  label.className = "field-label";
  label.textContent = field.label;
  row.appendChild(label);

  if (field.type === "tier") {
    const select = document.createElement("select");
    select.className = "tier-select";
    for (const tier of Object.keys(tierLabels).map(Number)) {
      const opt = document.createElement("option");
      opt.value = tier;
      opt.textContent = tierLabels[tier];
      if (tier === value) opt.selected = true;
      select.appendChild(opt);
    }
    select.addEventListener("change", () => onChange(Number(select.value)));
    row.appendChild(select);
  } else if (field.type === "count" || field.type === "int" || field.stepper) {
    const stepper = document.createElement("div");
    stepper.className = "stepper";
    const step = field.step ?? 1;

    const minus = document.createElement("button");
    minus.type = "button";
    minus.textContent = "-";

    const valueSpan = document.createElement("span");
    valueSpan.className = "value";
    valueSpan.textContent = value;

    const plus = document.createElement("button");
    plus.type = "button";
    plus.textContent = "+";

    const clamp = (n) => {
      let result = n;
      if (typeof field.min === "number") result = Math.max(field.min, result);
      if (typeof field.max === "number") result = Math.min(field.max, result);
      return result;
    };

    minus.addEventListener("click", () => {
      const next = clamp(Number(valueSpan.textContent) - step);
      valueSpan.textContent = next;
      onChange(next);
    });
    plus.addEventListener("click", () => {
      const next = clamp(Number(valueSpan.textContent) + step);
      valueSpan.textContent = next;
      onChange(next);
    });

    stepper.append(minus, valueSpan, plus);
    row.appendChild(stepper);
  } else if (field.type === "number") {
    const input = document.createElement("input");
    input.type = "number";
    input.inputMode = "decimal";
    input.className = "number-input";
    input.value = value;
    if (typeof field.min === "number") input.min = field.min;
    if (typeof field.max === "number") input.max = field.max;
    input.step = field.step ?? 1;

    input.addEventListener("change", () => {
      const parsed = Number(input.value);
      onChange(Number.isFinite(parsed) ? parsed : field.min ?? 0);
    });

    row.appendChild(input);
  } else if (field.type === "bool") {
    const toggle = document.createElement("label");
    toggle.className = "toggle";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = Boolean(value);

    const track = document.createElement("span");
    track.className = "track";

    input.addEventListener("change", () => onChange(input.checked ? 1 : 0));

    toggle.append(input, track);
    row.appendChild(toggle);
  }

  return row;
}

function renderForm(entry) {
  app.innerHTML = "";
  const tierLabels = isLegacyEntry(entry.date) ? LEGACY_PRAYER_TIER_LABELS : PRAYER_TIER_LABELS;
  const groups = [];
  const friday = isFriday(entry.date);
  for (const field of FIELD_SCHEMA) {
    if (field.fridayOnly && !friday) continue; // Jumma section only on Fridays
    if (!isFieldInEffect(field, entry.date)) continue; // e.g. old hifz fields before 8 Dec
    let group = groups.find((g) => g.name === field.group);
    if (!group) {
      group = { name: field.group, fields: [] };
      groups.push(group);
    }
    group.fields.push(field);
  }

  for (const group of groups) {
    const fieldset = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = group.name;
    fieldset.appendChild(legend);

    for (const field of group.fields) {
      const row = fieldRow(field, entry[field.key], (newValue) => {
        entry[field.key] = newValue;
        saveEntry(entry); // save-as-you-go, not just on submit
      }, tierLabels);
      fieldset.appendChild(row);
    }

    app.appendChild(fieldset);
  }
}

async function loadDate(date) {
  const existing = await getEntry(date);
  // Merge defaults UNDER existing data, not existing-or-defaults: a locally-cached
  // entry from before a field existed is missing that key entirely, and without this
  // merge it'd stay missing (silently neutral-scored) instead of getting its real
  // default - which matters a lot for fields like ayaat_memorized where the default
  // itself carries a deliberate penalty.
  currentEntry = existing
    ? { ...buildDefaultEntry(), ...existing }
    : { ...buildDefaultEntry(), date, entry_id: null, submitted_at: null, synced: false };
  renderForm(currentEntry);
  statusLine.textContent = currentEntry.submitted_at
    ? `Submitted at ${new Date(currentEntry.submitted_at).toLocaleTimeString()}`
    : "Not submitted yet";
}

async function handleSubmit() {
  if (!currentEntry.entry_id) {
    currentEntry.entry_id = crypto.randomUUID();
  }
  currentEntry.submitted_at = new Date().toISOString();
  currentEntry.synced = false;
  await saveEntry(currentEntry);

  const { total } = calculateDailyScore(currentEntry, SCORE_CONFIG);
  statusLine.textContent = `Saved. Today's score: ${total}`;

  if (navigator.onLine) {
    await trySyncAll();
  } else {
    await requestBackgroundSync();
  }

  const refreshed = await getEntry(currentEntry.date);
  if (refreshed?.synced) {
    statusLine.textContent = `Synced. Today's score: ${total}`;
  }
}

// No phone number in the link: this repo is public, so the recipient is picked inside
// WhatsApp instead of being hardcoded here.
// The chilla day is worked out at press time from every saved day (see js/chilla.js).
async function handleWhatsApp() {
  const byDate = new Map((await getAllEntries()).map((e) => [e.date, e]));
  byDate.set(currentEntry.date, currentEntry);
  const chilla = chillaFor(currentEntry.date, (date) => byDate.get(date) ?? null);
  const url = `https://wa.me/?text=${encodeURIComponent(buildWhatsAppMessage(currentEntry, chilla))}`;
  if (!window.open(url, "_blank")) window.location.href = url;
}

datePicker.addEventListener("change", () => loadDate(datePicker.value));
submitBtn.addEventListener("click", () => handleSubmit());
whatsappBtn.addEventListener("click", () => handleWhatsApp());
window.addEventListener("online", () => trySyncAll());

if ("serviceWorker" in navigator) {
  // updateViaCache "none": update checks fetch the service worker AND its imported modules
  // fresh, so a stale HTTP-cached module can't break a new worker's install.
  navigator.serviceWorker.register("service-worker.js", { type: "module", updateViaCache: "none" }).catch((err) => {
    console.warn("Service worker registration failed", err);
  });
}

datePicker.value = todayISO();
loadDate(datePicker.value);
trySyncAll();
