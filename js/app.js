import {
  FIELD_SCHEMA, SCORE_CONFIG, buildDefaultEntry, isLegacyEntry, isFriday, isFieldInEffect,
  isComputedField, PRAYER_TIER_LABELS, LEGACY_PRAYER_TIER_LABELS,
} from "./config.js";
import { prepareQuranEntry, applyQuranPosition, pagesBetween, stepPage, advancePage } from "./quran.js";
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

// opts.computed: read-only value. opts.register(show): gets a function that redraws the
// value, so rows worked out from other fields (Quran pages) update as you tap.
// opts.nextValue(current, +1/-1): custom +/- step (Quran last page wraps 611 -> 2);
// returning null ignores the tap.
function fieldRow(field, value, onChange, tierLabels, opts = {}) {
  const row = document.createElement("div");
  row.className = "field-row";

  const label = document.createElement("span");
  label.className = "field-label";
  label.textContent = field.label;
  row.appendChild(label);

  if (opts.computed) {
    row.classList.add("computed");
    const valueSpan = document.createElement("span");
    valueSpan.className = "computed-value";
    const show = (v) => { valueSpan.textContent = v ?? ""; };
    show(value);
    opts.register?.(show);
    row.appendChild(valueSpan);
  } else if (field.type === "tier") {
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
    const nextValue = opts.nextValue ?? ((current, direction) => clamp(current + direction * step));
    opts.register?.((v) => { valueSpan.textContent = v; });

    const tap = (direction) => {
      const next = nextValue(Number(valueSpan.textContent), direction);
      if (next === null) return;
      valueSpan.textContent = next;
      onChange(next);
    };
    minus.addEventListener("click", () => tap(-1));
    plus.addEventListener("click", () => tap(1));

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
    opts.register?.((v) => { input.value = v; });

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

  // Redraws every registered value after a change (Quran manzil/total are worked out from
  // the other Quran fields).
  const redraw = {};
  const redrawAll = () => { for (const [key, show] of Object.entries(redraw)) show(entry[key] ?? ""); };

  for (const group of groups) {
    const fieldset = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = group.name;
    fieldset.appendChild(legend);

    for (const field of group.fields) {
      const opts = { register: (show) => { redraw[field.key] = show; } };
      if (isComputedField(field, entry.date)) opts.computed = true;
      if (field.quranPage) {
        // Can't go back past the page today started after; 611 -> 2 starts a new khatm.
        opts.nextValue = (current, direction) =>
          (direction < 0 && pagesBetween(Number(entry.quran_start_page), current) === 0
            ? null : stepPage(current, direction));
      }
      const row = fieldRow(field, entry[field.key], (newValue) => {
        // Correcting the start page keeps today's manzil count: the last page moves with it.
        if (field.key === "quran_start_page") {
          entry.quran_last_page = advancePage(newValue, Number(entry.quran_manzil_pages) || 0);
        }
        entry[field.key] = newValue;
        applyQuranPosition(entry);
        redrawAll();
        saveEntry(entry); // save-as-you-go, not just on submit
      }, tierLabels, opts);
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
  // Quran: start from the last page of the days before (js/quran.js).
  prepareQuranEntry(currentEntry, existing, await getAllEntries());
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
