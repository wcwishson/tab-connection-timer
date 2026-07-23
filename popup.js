import {
  formatScheduleState,
  getScheduleState,
  normalizeSettings,
  validateScheduleSettings,
  TIME_ZONE
} from "./schedule.js";
import { loadTimerState } from "./state.js";

const SETTINGS_KEY = "settings";
const elements = {
  phase: document.querySelector("#phase"),
  selectedTabs: document.querySelector("#selected-tabs"),
  status: document.querySelector("#status"),
  scheduleSummary: document.querySelector("#schedule-summary"),
  startTime: document.querySelector("#start-time"),
  endTime: document.querySelector("#end-time"),
  pauseWeekends: document.querySelector("#pause-weekends"),
  saveSchedule: document.querySelector("#save-schedule"),
  message: document.querySelector("#message"),
  indicator: document.querySelector("#indicator"),
  enable: document.querySelector("#enable"),
  disableTab: document.querySelector("#disable-tab"),
  toggleTimer: document.querySelector("#toggle-timer")
};

let clockSettings = normalizeSettings();
let timerEnabled = true;

function isSupportedUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] ?? null;
}

async function getSettings() {
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  return normalizeSettings(result[SETTINGS_KEY]);
}

function updateClock() {
  const now = new Date();
  const schedule = getScheduleState(now, clockSettings);
  const phase = timerEnabled
    ? schedule.sleeping
      ? "Sleep period"
      : "Active period"
    : "Timer disabled";
  elements.phase.textContent = `${phase} - ${formatScheduleState(now, clockSettings)}`;
}

function labelStatus(state) {
  if (state.targets.length === 0) return "No tabs selected";
  if (!state.enabled) return "Disabled for all";

  const sleeping = state.targets.filter((target) => target.sleeping).length;
  const moved = state.targets.filter(
    (target) => target.status === "target-navigated-away"
  ).length;
  const active = state.targets.length - sleeping - moved;

  if (moved > 0) return `${active} active, ${sleeping} sleeping, ${moved} moved`;
  if (sleeping === state.targets.length) return "All sleeping";
  if (sleeping > 0) return `${active} active, ${sleeping} sleeping`;
  return `${active} active`;
}

function defaultMessage(activeTab, currentTarget) {
  if (currentTarget) return `Times use ${TIME_ZONE}.`;
  if (!activeTab || !isSupportedUrl(activeTab.url)) {
    return "Open a web page before enabling.";
  }
  return `Times use ${TIME_ZONE}.`;
}

function renderSelectedTabs(targets) {
  if (targets.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-selection";
    empty.textContent = "None";
    elements.selectedTabs.replaceChildren(empty);
    return;
  }

  const rows = targets.map((target) => {
    const row = document.createElement("li");
    const title = document.createElement("span");
    const remove = document.createElement("button");

    title.textContent = target.title;
    remove.type = "button";
    remove.className = "remove-selected-tab";
    remove.textContent = "\u00d7";
    remove.title = `Remove ${target.title}`;
    remove.setAttribute("aria-label", `Remove ${target.title}`);
    remove.addEventListener("click", async () => {
      remove.disabled = true;
      await chrome.runtime.sendMessage({ type: "REMOVE_TAB", tabId: target.tabId });
      await render();
    });

    row.append(title, remove);
    return row;
  });
  elements.selectedTabs.replaceChildren(...rows);
}

async function render(feedback = null) {
  const [activeTab, state, settings] = await Promise.all([
    getActiveTab(),
    loadTimerState(),
    getSettings()
  ]);
  const currentTarget = state.targets.find((target) => target.tabId === activeTab?.id);
  const allSleeping =
    state.targets.length > 0 && state.targets.every((target) => target.sleeping);

  clockSettings = settings;
  timerEnabled = state.enabled;
  updateClock();
  renderSelectedTabs(state.targets);
  elements.status.textContent = labelStatus(state);
  elements.scheduleSummary.textContent = `${settings.startTime}-${settings.endTime}, ${
    settings.pauseWeekends ? "weekends paused" : "every day"
  }`;
  elements.startTime.value = settings.startTime;
  elements.endTime.value = settings.endTime;
  elements.pauseWeekends.checked = settings.pauseWeekends;
  elements.indicator.className = `indicator ${
    state.enabled && state.targets.length > 0 ? (allSleeping ? "sleeping" : "awake") : ""
  }`;
  elements.enable.disabled =
    !activeTab || !isSupportedUrl(activeTab.url) || Boolean(currentTarget);
  elements.disableTab.disabled = !currentTarget;
  elements.toggleTimer.disabled = state.targets.length === 0;
  elements.toggleTimer.textContent = state.enabled ? "Disable timer" : "Enable timer";
  elements.message.className = `message${feedback?.error ? " error" : ""}`;
  elements.message.textContent =
    feedback?.text ?? defaultMessage(activeTab, currentTarget);
}

elements.saveSchedule.addEventListener("click", async () => {
  const settings = {
    startTime: elements.startTime.value,
    endTime: elements.endTime.value,
    pauseWeekends: elements.pauseWeekends.checked
  };
  const validationError = validateScheduleSettings(settings);
  if (validationError) {
    elements.message.className = "message error";
    elements.message.textContent = validationError;
    return;
  }

  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
  await chrome.runtime.sendMessage({ type: "RECONCILE" });
  await render({ text: "Schedule saved.", error: false });
});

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

  await chrome.runtime.sendMessage({ type: "REMOVE_TAB", tabId: tab.id });
  await render();
});

elements.toggleTimer.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "TOGGLE_TIMER" });
  await render();
});

setInterval(updateClock, 1000);
void render();
