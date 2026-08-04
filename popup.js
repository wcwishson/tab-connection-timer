import {
  CONNECTION_MODES,
  getScheduleState,
  normalizeSettings,
  validateScheduleSettings,
  WEEKDAYS
} from "./schedule.js";
import { loadTimerState } from "./state.js";

const windowView =
  new URLSearchParams(globalThis.location?.search ?? "").get("view") === "window";
if (windowView) document.documentElement.classList.add("window-view");

const elements = {
  phase: document.querySelector("#phase"),
  selectedTabs: document.querySelector("#selected-tabs"),
  status: document.querySelector("#status"),
  tabCount: document.querySelector("#tab-count"),
  message: document.querySelector("#message"),
  indicator: document.querySelector("#indicator"),
  enable: document.querySelector("#enable"),
  disableTab: document.querySelector("#disable-tab"),
  openWindow: document.querySelector("#open-window"),
  toggleTimer: document.querySelector("#toggle-timer")
};

let timerEnabled = true;
let clockTargets = [];

function isSupportedUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

async function getActiveTab() {
  if (windowView) {
    try {
      const browserWindow = await chrome.windows.getLastFocused({
        populate: true,
        windowTypes: ["normal"]
      });
      return browserWindow.tabs?.find((tab) => tab.active) ?? null;
    } catch {
      return null;
    }
  }

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] ?? null;
}

function targetPhase(target, now) {
  if (target.status === "closed") return { label: "Closed", tone: "closed" };
  if (!timerEnabled) return { label: "Timer off", tone: "off" };
  if (target.enabled === false) return { label: "Control paused", tone: "control-off" };
  if (target.status === "target-navigated-away") {
    return { label: "Tab changed", tone: "warning" };
  }

  const sleeping = getScheduleState(now, target.schedule).sleeping;
  return sleeping
    ? { label: "Paused", tone: "paused" }
    : { label: "Active", tone: "active" };
}

function summarizeTargets(now) {
  if (clockTargets.length === 0) return "No tabs selected";
  if (!timerEnabled) return "Disabled for all";

  const counts = {
    Active: 0,
    Paused: 0,
    Closed: 0,
    "Control paused": 0,
    "Tab changed": 0
  };
  for (const { target } of clockTargets) {
    counts[targetPhase(target, now).label] += 1;
  }

  return [
    counts.Active && `${counts.Active} active`,
    counts.Paused && `${counts.Paused} paused`,
    counts["Control paused"] && `${counts["Control paused"]} control paused`,
    counts.Closed && `${counts.Closed} closed`,
    counts["Tab changed"] && `${counts["Tab changed"]} changed`
  ]
    .filter(Boolean)
    .join(", ");
}

function updateClock() {
  const now = new Date();
  const clock = getScheduleState(now);
  elements.phase.textContent = `${clock.weekday} ${clock.time} - China time`;

  for (const entry of clockTargets) {
    const phase = targetPhase(entry.target, now);
    entry.status.textContent = phase.label;
    entry.status.className = `tab-state ${phase.tone}`;
  }

  elements.status.textContent = summarizeTargets(now);
  const phases = clockTargets.map(({ target }) => targetPhase(target, now).label);
  const indicatorState =
    timerEnabled && phases.includes("Active")
      ? "awake"
      : timerEnabled && phases.includes("Paused")
        ? "sleeping"
        : "";
  elements.indicator.className = `indicator${indicatorState ? ` ${indicatorState}` : ""}`;
}

function setMessage(text, error = false) {
  elements.message.className = `message${error ? " error" : ""}`;
  elements.message.textContent = text;
}

function defaultMessage(activeTab, currentTarget) {
  if (currentTarget || (activeTab && isSupportedUrl(activeTab.url))) return "";
  return "Open a web page before enabling.";
}

function createTimeField(targetId, field, labelText, value) {
  const label = document.createElement("label");
  const caption = document.createElement("span");
  const input = document.createElement("input");

  label.className = "time-field";
  input.id = `${field}-${targetId}`;
  input.type = "time";
  input.required = true;
  input.value = value;
  input.setAttribute("data-field", field);
  label.htmlFor = input.id;
  caption.textContent = labelText;
  label.append(caption, input);
  return { label, input };
}

function createTabSchedule(target, activeTabId) {
  const schedule = normalizeSettings(target.schedule);
  const row = document.createElement("li");
  const heading = document.createElement("div");
  const identity = document.createElement("div");
  const title = document.createElement("strong");
  const meta = document.createElement("div");
  const status = document.createElement("span");
  const currentLabel = document.createElement("span");
  const remove = document.createElement("button");
  const editor = document.createElement("div");
  const controlLabel = document.createElement("label");
  const control = document.createElement("input");
  const controlText = document.createElement("span");
  const modeLabel = document.createElement("label");
  const modeCaption = document.createElement("span");
  const mode = document.createElement("select");
  const timeFields = document.createElement("div");
  const start = createTimeField(target.targetId, "start-time", "Start", schedule.startTime);
  const end = createTimeField(target.targetId, "end-time", "End", schedule.endTime);
  const daysField = document.createElement("fieldset");
  const daysLegend = document.createElement("legend");
  const daysGrid = document.createElement("div");
  const dayInputs = [];
  const footer = document.createElement("div");
  const save = document.createElement("button");
  const isCurrent = target.tabId === activeTabId;
  const isClosed = target.status === "closed";

  row.className = `tab-schedule${isCurrent ? " current" : ""}${isClosed ? " closed" : ""}`;
  row.setAttribute("data-target-id", target.targetId);
  if (Number.isInteger(target.tabId)) row.setAttribute("data-tab-id", target.tabId);
  heading.className = "tab-heading";
  identity.className = "tab-identity";
  title.className = "tab-title";
  title.textContent = target.title;
  title.title = target.title;
  meta.className = "tab-meta";
  status.className = "tab-state";
  currentLabel.className = "current-label";
  currentLabel.textContent = isCurrent ? "Current tab" : "";
  remove.type = "button";
  remove.className = "remove-selected-tab";
  remove.textContent = "\u00d7";
  remove.title = `Remove ${target.title}`;
  remove.setAttribute("aria-label", `Remove ${target.title}`);
  remove.setAttribute("data-action", "remove");

  editor.className = "schedule-editor";
  controlLabel.className = "checkbox-field control-field";
  control.type = "checkbox";
  control.checked = target.enabled !== false;
  control.setAttribute("data-field", "control-enabled");
  controlText.textContent = "Control this tab";
  modeLabel.className = "mode-field";
  mode.id = `connection-mode-${target.targetId}`;
  mode.setAttribute("data-field", "connection-mode");
  modeLabel.htmlFor = mode.id;
  modeCaption.textContent = "Window behavior";
  for (const [value, label] of [
    [CONNECTION_MODES.CONNECT, "Connect during this window"],
    [CONNECTION_MODES.DISCONNECT, "Disconnect during this window"]
  ]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    mode.append(option);
  }
  mode.value = schedule.connectionMode;
  timeFields.className = "time-fields";
  daysField.className = "days-field";
  daysLegend.textContent = "Apply window on";
  daysGrid.className = "weekday-grid";
  for (const day of WEEKDAYS) {
    const dayLabel = document.createElement("label");
    const dayInput = document.createElement("input");
    const dayText = document.createElement("span");

    dayLabel.className = "weekday-option";
    dayInput.type = "checkbox";
    dayInput.value = day;
    dayInput.checked = schedule.windowDays.includes(day);
    dayInput.setAttribute("data-field", "window-day");
    dayInput.setAttribute("data-day", day);
    dayInput.setAttribute("aria-label", day);
    dayText.textContent = day;
    dayLabel.append(dayInput, dayText);
    daysGrid.append(dayLabel);
    dayInputs.push(dayInput);
  }
  footer.className = "schedule-footer";
  save.type = "button";
  save.className = "save-tab-schedule";
  save.textContent = "Save schedule";
  save.setAttribute("data-action", "save");

  remove.addEventListener("click", async () => {
    remove.disabled = true;
    await chrome.runtime.sendMessage({ type: "REMOVE_TAB", targetId: target.targetId });
    await render();
  });

  control.addEventListener("change", async () => {
    const enabled = control.checked;
    control.disabled = true;
    const result = await chrome.runtime.sendMessage({
      type: "SET_TAB_CONTROL",
      targetId: target.targetId,
      enabled
    });
    if (!result?.ok) {
      control.checked = !enabled;
      control.disabled = false;
      setMessage(result?.error ?? "Could not update control for this tab.", true);
      return;
    }
    await render({
      text: `${enabled ? "Control resumed" : "Control paused"} for ${target.title}.`
    });
  });

  save.addEventListener("click", async () => {
    const updatedSchedule = {
      startTime: start.input.value,
      endTime: end.input.value,
      windowDays: dayInputs.filter((input) => input.checked).map((input) => input.value),
      connectionMode: mode.value
    };
    const validationError = validateScheduleSettings(updatedSchedule);
    if (validationError) {
      setMessage(validationError, true);
      return;
    }

    save.disabled = true;
    const result = await chrome.runtime.sendMessage({
      type: "UPDATE_TAB_SCHEDULE",
      targetId: target.targetId,
      schedule: updatedSchedule
    });
    if (!result?.ok) {
      setMessage(result?.error ?? "Could not save this schedule.", true);
      save.disabled = false;
      return;
    }
    await render({ text: `Schedule saved for ${target.title}.` });
  });

  meta.append(status, currentLabel);
  identity.append(title, meta);
  heading.append(identity, remove);
  controlLabel.append(control, controlText);
  modeLabel.append(modeCaption, mode);
  timeFields.append(start.label, end.label);
  daysField.append(daysLegend, daysGrid);
  footer.append(save);
  editor.append(controlLabel, modeLabel, timeFields, daysField, footer);
  row.append(heading, editor);
  clockTargets.push({ target: { ...target, schedule }, status });
  return row;
}

function renderSelectedTabs(targets, activeTabId) {
  clockTargets = [];
  if (targets.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-selection";
    empty.textContent = "No tabs selected";
    elements.selectedTabs.replaceChildren(empty);
    return;
  }

  elements.selectedTabs.replaceChildren(
    ...targets.map((target) => createTabSchedule(target, activeTabId))
  );
}

async function render(feedback = null) {
  const [activeTab, state] = await Promise.all([getActiveTab(), loadTimerState()]);
  const currentTarget = state.targets.find((target) => target.tabId === activeTab?.id);

  timerEnabled = state.enabled;
  renderSelectedTabs(state.targets, activeTab?.id);
  elements.tabCount.textContent = String(state.targets.length);
  elements.enable.disabled =
    !activeTab || !isSupportedUrl(activeTab.url) || Boolean(currentTarget);
  elements.disableTab.disabled = !currentTarget;
  elements.toggleTimer.disabled = state.targets.length === 0;
  elements.toggleTimer.textContent = state.enabled
    ? "Disable timer for all tabs"
    : "Enable timer for all tabs";
  setMessage(feedback?.text ?? defaultMessage(activeTab, currentTarget), feedback?.error);
  updateClock();
}

elements.enable.addEventListener("click", async () => {
  const tab = await getActiveTab();
  if (!tab || !isSupportedUrl(tab.url)) return;

  await chrome.runtime.sendMessage({
    type: "ADD_TAB",
    tab: {
      id: tab.id,
      windowId: tab.windowId,
      url: tab.url,
      title: tab.title
    }
  });
  await render();
});

elements.disableTab.addEventListener("click", async () => {
  const tab = await getActiveTab();
  if (!tab) return;
  const state = await loadTimerState();
  const currentTarget = state.targets.find((target) => target.tabId === tab.id);
  if (!currentTarget) return;

  await chrome.runtime.sendMessage({ type: "REMOVE_TAB", targetId: currentTarget.targetId });
  await render();
});

elements.openWindow.addEventListener("click", async () => {
  await chrome.windows.create({
    url: chrome.runtime.getURL("popup.html?view=window"),
    type: "popup",
    width: 520,
    height: 700,
    focused: true
  });
});

elements.toggleTimer.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "TOGGLE_TIMER" });
  await render();
});

setInterval(updateClock, 1000);

async function initialize() {
  try {
    await chrome.runtime.sendMessage({ type: "RECONCILE" });
  } catch {
    // The controls can still render from saved state while the worker restarts.
  }
  await render();
}

void initialize();
