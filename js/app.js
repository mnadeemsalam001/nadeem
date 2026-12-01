import { FIELD_SCHEMA, SCORE_CONFIG, buildDefaultEntry, isLegacyEntry } from "./config.js";
import { calculateDailyScore } from "./scoring.js";
import { getEntry, saveEntry } from "./db.js";
import { trySyncAll, requestBackgroundSync } from "./sync.js";
import { buildWhatsAppMessage } from "./whatsapp.js";

const TIER_LABELS = {
  1: "1 - Qaza",
  2: "2 - Offered Alone",
  3: "3 - Jamaat",
  4: "4 - Aqamat",
  5: "5 - Imamat",
};

// Shown only when opening a date before SCHEMA_CUTOVER_DATE, so old days display and
// edit under the scale they were recorded with.
const LEGACY_TIER_LABELS = {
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
  } else if (field.type === "count" || field.type === "int") {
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
  const tierLabels = isLegacyEntry(entry.date) ? LEGACY_TIER_LABELS : TIER_LABELS;
  const groups = [];
  for (const field of FIELD_SCHEMA) {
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
function handleWhatsApp() {
  const url = `https://wa.me/?text=${encodeURIComponent(buildWhatsAppMessage(currentEntry))}`;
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
