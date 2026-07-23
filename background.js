import { getScheduleState, normalizeSettings } from "./schedule.js";
import { loadTimerState, saveTimerState } from "./state.js";

const ALARM_NAME = "robinhood-tab-timer";
const SETTINGS_KEY = "settings";
const SLEEP_URL = chrome.runtime.getURL("sleep.html");
const SLEEP_TITLES = new Set(["Robinhood connection paused", "Tab connection paused"]);

export function isSupportedUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isSameSite(value, savedValue) {
  try {
    const current = new URL(value);
    const saved = new URL(savedValue);
    return isSupportedUrl(current.href) && current.hostname === saved.hostname;
  } catch {
    return false;
  }
}

async function getSettings() {
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  return normalizeSettings(result[SETTINGS_KEY]);
}

async function getTab(tabId) {
  try {
    return await chrome.tabs.get(tabId);
  } catch {
    return null;
  }
}

function tabTitle(tab, fallback) {
  const title = typeof tab?.title === "string" ? tab.title.trim() : "";
  return title && !SLEEP_TITLES.has(title) ? title : fallback;
}

async function setBadge(state) {
  if (state.targets.length === 0) {
    await chrome.action.setBadgeText({ text: "" });
    return;
  }

  if (!state.enabled) {
    await chrome.action.setBadgeBackgroundColor({ color: "#5f6368" });
    await chrome.action.setBadgeText({ text: "OFF" });
    return;
  }

  const allSleeping = state.targets.every((target) => target.sleeping);
  await chrome.action.setBadgeBackgroundColor({ color: allSleeping ? "#5f6368" : "#137333" });
  await chrome.action.setBadgeText({ text: allSleeping ? "Zz" : "ON" });
}

async function reconcileTarget(target, timerEnabled, shouldSleep, reason, now) {
  const tab = await getTab(target.tabId);
  if (!tab) return null;

  const actionDetails = {
    lastActionAt: now.toISOString(),
    lastReason: reason
  };

  if (!timerEnabled) {
    if (tab.url === SLEEP_URL && isSupportedUrl(target.originalUrl)) {
      await chrome.tabs.update(tab.id, { url: target.originalUrl });
    }
    return {
      ...target,
      sleeping: false,
      status: "timer-disabled",
      ...actionDetails
    };
  }

  if (shouldSleep) {
    if (tab.url === SLEEP_URL) {
      return { ...target, sleeping: true, status: "sleeping" };
    }
    if (!isSameSite(tab.url, target.originalUrl)) {
      return { ...target, sleeping: false, status: "target-navigated-away" };
    }

    await chrome.tabs.update(tab.id, { url: SLEEP_URL });
    return {
      ...target,
      originalUrl: tab.url,
      title: tabTitle(tab, target.title),
      sleeping: true,
      status: "sleeping",
      ...actionDetails
    };
  }

  if (tab.url === SLEEP_URL && isSupportedUrl(target.originalUrl)) {
    await chrome.tabs.update(tab.id, { url: target.originalUrl });
    return {
      ...target,
      sleeping: false,
      status: "awake",
      ...actionDetails
    };
  }

  if (!isSameSite(tab.url, target.originalUrl)) {
    return { ...target, sleeping: false, status: "target-navigated-away" };
  }

  return {
    ...target,
    originalUrl: tab.url,
    title: tabTitle(tab, target.title),
    sleeping: false,
    status: "awake"
  };
}

export async function reconcile(reason = "timer", now = new Date()) {
  const state = await loadTimerState();
  const settings = await getSettings();
  const shouldSleep = state.enabled && getScheduleState(now, settings).sleeping;
  const targets = (
    await Promise.all(
      state.targets.map((target) =>
        reconcileTarget(target, state.enabled, shouldSleep, reason, now)
      )
    )
  ).filter(Boolean);
  const updated = await saveTimerState({ ...state, targets });
  await setBadge(updated);

  return {
    ok: true,
    status: !updated.enabled ? "disabled" : shouldSleep ? "sleeping" : "awake",
    targetCount: updated.targets.length
  };
}

export async function addTab(tab, now = new Date()) {
  if (!Number.isInteger(tab?.id) || !isSupportedUrl(tab.url)) {
    return { ok: false, status: "unsupported-url" };
  }

  const state = await loadTimerState();
  if (state.targets.some((target) => target.tabId === tab.id)) {
    return { ok: true, status: "already-selected" };
  }

  state.targets.push({
    tabId: tab.id,
    windowId: tab.windowId,
    originalUrl: tab.url,
    title: tabTitle(tab, "Selected tab"),
    sleeping: false,
    status: state.enabled ? "awake" : "timer-disabled",
    armedAt: now.toISOString()
  });
  await saveTimerState(state);
  await reconcile("tab-added", now);
  return { ok: true, status: "added" };
}

export async function removeTab(tabId, reason = "tab-removed") {
  const state = await loadTimerState();
  const target = state.targets.find((candidate) => candidate.tabId === tabId);
  if (!target) return { ok: false, status: "not-selected" };

  const tab = await getTab(tabId);
  if (tab?.url === SLEEP_URL && isSupportedUrl(target.originalUrl)) {
    await chrome.tabs.update(tabId, { url: target.originalUrl });
  }

  const updated = await saveTimerState({
    ...state,
    targets: state.targets.filter((candidate) => candidate.tabId !== tabId)
  });
  await setBadge(updated);
  return { ok: true, status: "removed", reason };
}

export async function toggleTimer(reason = "timer-toggled", now = new Date()) {
  const state = await loadTimerState();
  const enabled = !state.enabled;
  await saveTimerState({ ...state, enabled });
  const result = await reconcile(reason, now);
  return { ...result, enabled };
}

async function ensureAlarm() {
  const alarm = await chrome.alarms.get(ALARM_NAME);
  if (!alarm) {
    await chrome.alarms.create(ALARM_NAME, { periodInMinutes: 1 });
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void ensureAlarm();
  void reconcile("installed");
});

chrome.runtime.onStartup.addListener(() => {
  void ensureAlarm();
  void reconcile("browser-startup");
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    void reconcile("scheduled-check");
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  let operation;
  if (message?.type === "RECONCILE") operation = reconcile("popup");
  if (message?.type === "ADD_TAB") operation = addTab(message.tab);
  if (message?.type === "REMOVE_TAB") operation = removeTab(message.tabId);
  if (message?.type === "TOGGLE_TIMER") operation = toggleTimer();
  if (!operation) return false;

  operation.then(sendResponse, (error) =>
    sendResponse({ ok: false, status: "error", error: error.message })
  );
  return true;
});

void ensureAlarm();
void reconcile("service-worker-start");
