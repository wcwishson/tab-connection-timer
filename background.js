import {
  getScheduleState,
  normalizeSettings,
  validateScheduleSettings
} from "./schedule.js";
import { loadTimerState, saveTimerState } from "./state.js";

const ALARM_NAME = "robinhood-tab-timer";
const SLEEP_URL = chrome.runtime.getURL("sleep.html");
const SLEEP_TITLES = new Set([
  "Robinhood connection paused",
  "Tab connection paused",
  "Paused by Tab Connection Timer"
]);

function sleepTargetId(value) {
  try {
    const current = new URL(value);
    const sleepPage = new URL(SLEEP_URL);
    if (
      current.protocol !== sleepPage.protocol ||
      current.host !== sleepPage.host ||
      current.pathname !== sleepPage.pathname
    ) {
      return null;
    }
    return current.hash.startsWith("#target=")
      ? decodeURIComponent(current.hash.slice("#target=".length))
      : "";
  } catch {
    return null;
  }
}

function sleepUrlForTarget(targetId) {
  return `${SLEEP_URL}#target=${encodeURIComponent(targetId)}`;
}

function isSleepUrl(value) {
  return sleepTargetId(value) !== null;
}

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

function isSamePage(value, savedValue) {
  try {
    const current = new URL(value);
    const saved = new URL(savedValue);
    current.hash = "";
    saved.hash = "";
    return isSupportedUrl(current.href) && current.href === saved.href;
  } catch {
    return false;
  }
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

function findTarget(state, identifier) {
  return state.targets.find(
    (target) => target.targetId === identifier || target.tabId === identifier
  );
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

  const controlledTargets = state.targets.filter(
    (target) => target.status !== "closed" && target.enabled !== false
  );
  if (controlledTargets.length === 0) {
    await chrome.action.setBadgeBackgroundColor({ color: "#5f6368" });
    await chrome.action.setBadgeText({ text: "--" });
    return;
  }

  const allSleeping = controlledTargets.every((target) => target.sleeping);
  await chrome.action.setBadgeBackgroundColor({ color: allSleeping ? "#5f6368" : "#137333" });
  await chrome.action.setBadgeText({ text: allSleeping ? "Zz" : "ON" });
}

async function reconcileTarget(target, timerEnabled, shouldSleep, reason, now) {
  if (target.status === "closed" || !Number.isInteger(target.tabId)) {
    return { ...target, tabId: null, windowId: null, status: "closed" };
  }

  const tab = await getTab(target.tabId);
  const actionDetails = {
    lastActionAt: now.toISOString(),
    lastReason: reason
  };

  if (!tab) {
    return {
      ...target,
      tabId: null,
      windowId: null,
      status: "closed",
      closedAt: target.closedAt ?? now.toISOString(),
      ...actionDetails
    };
  }

  if (!timerEnabled || target.enabled === false) {
    if (isSleepUrl(tab.url) && isSupportedUrl(target.originalUrl)) {
      await chrome.tabs.update(tab.id, { url: target.originalUrl });
    }
    return {
      ...target,
      sleeping: false,
      status: timerEnabled ? "target-disabled" : "timer-disabled",
      ...actionDetails
    };
  }

  if (shouldSleep) {
    if (isSleepUrl(tab.url)) {
      return { ...target, sleeping: true, status: "sleeping" };
    }
    if (!isSameSite(tab.url, target.originalUrl)) {
      return { ...target, sleeping: false, status: "target-navigated-away" };
    }

    await chrome.tabs.update(tab.id, { url: sleepUrlForTarget(target.targetId) });
    return {
      ...target,
      originalUrl: tab.url,
      title: tabTitle(tab, target.title),
      sleeping: true,
      status: "sleeping",
      ...actionDetails
    };
  }

  if (isSleepUrl(tab.url) && isSupportedUrl(target.originalUrl)) {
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
  const targets = await Promise.all(
    state.targets.map((target) =>
      reconcileTarget(
        target,
        state.enabled,
        state.enabled && target.enabled !== false && getScheduleState(now, target.schedule).sleeping,
        reason,
        now
      )
    )
  );
  const updated = await saveTimerState({ ...state, targets });
  await setBadge(updated);

  const openTargets = updated.targets.filter((target) => target.status !== "closed");
  const sleepingCount = openTargets.filter((target) => target.sleeping).length;
  const hasClosedTargets = openTargets.length !== updated.targets.length;
  const status = !updated.enabled
    ? "disabled"
    : openTargets.length === 0
      ? "closed"
      : hasClosedTargets
        ? "mixed"
        : sleepingCount === openTargets.length
      ? "sleeping"
      : sleepingCount === 0
        ? "awake"
        : "mixed";

  return {
    ok: true,
    status,
    targetCount: updated.targets.length,
    openTargetCount: openTargets.length
  };
}

async function canReconnectTarget(target) {
  if (target.status === "closed" || !Number.isInteger(target.tabId)) return true;
  return (await getTab(target.tabId)) === null;
}

function isReconnectCandidate(tab, target) {
  const pausedTargetId = sleepTargetId(tab.url);
  return (
    isSamePage(tab.url, target.originalUrl) ||
    (pausedTargetId !== null &&
      target.sleeping &&
      (!pausedTargetId || pausedTargetId === target.targetId))
  );
}

export async function reconnectTab(tab, reason = "tab-reopened", now = new Date()) {
  if (!Number.isInteger(tab?.id)) {
    return { ok: false, status: "unsupported-tab" };
  }

  const state = await loadTimerState();
  if (state.targets.some((target) => target.tabId === tab.id && target.status !== "closed")) {
    return { ok: true, status: "already-selected" };
  }

  let target = null;
  for (const candidate of state.targets) {
    if (isReconnectCandidate(tab, candidate) && (await canReconnectTarget(candidate))) {
      target = candidate;
      break;
    }
  }
  if (!target) return { ok: false, status: "no-match" };

  const attachedTarget = {
    ...target,
    tabId: tab.id,
    windowId: Number.isInteger(tab.windowId) ? tab.windowId : null,
    title: tabTitle(tab, target.title),
    status: !state.enabled
      ? "timer-disabled"
      : target.enabled === false
        ? "target-disabled"
        : "awake",
    reconnectedAt: now.toISOString(),
    closedAt: null
  };
  await saveTimerState({
    ...state,
    targets: state.targets.map((candidate) =>
      candidate.targetId === target.targetId ? attachedTarget : candidate
    )
  });
  await reconcile(reason, now);
  return { ok: true, status: "reconnected", targetId: target.targetId };
}

export async function markTabClosed(tabId, reason = "tab-closed", now = new Date()) {
  const state = await loadTimerState();
  const target = state.targets.find(
    (candidate) => candidate.tabId === tabId && candidate.status !== "closed"
  );
  if (!target) return { ok: false, status: "not-selected" };

  const updated = await saveTimerState({
    ...state,
    targets: state.targets.map((candidate) =>
      candidate.targetId === target.targetId
        ? {
            ...candidate,
            tabId: null,
            windowId: null,
            status: "closed",
            closedAt: now.toISOString(),
            lastActionAt: now.toISOString(),
            lastReason: reason
          }
        : candidate
    )
  });
  await setBadge(updated);
  return { ok: true, status: "closed", targetId: target.targetId };
}

export async function addTab(tab, now = new Date()) {
  if (!Number.isInteger(tab?.id) || !isSupportedUrl(tab.url)) {
    return { ok: false, status: "unsupported-url" };
  }

  const reconnectResult = await reconnectTab(tab, "tab-reenabled", now);
  if (reconnectResult.status !== "no-match") return reconnectResult;

  const state = await loadTimerState();
  state.targets.push({
    targetId: globalThis.crypto.randomUUID(),
    tabId: tab.id,
    windowId: tab.windowId,
    originalUrl: tab.url,
    title: tabTitle(tab, "Selected tab"),
    enabled: true,
    sleeping: false,
    status: state.enabled ? "awake" : "timer-disabled",
    schedule: normalizeSettings(),
    armedAt: now.toISOString()
  });
  await saveTimerState(state);
  await reconcile("tab-added", now);
  return { ok: true, status: "added" };
}

export async function updateTabSchedule(
  targetId,
  settings,
  reason = "schedule-updated",
  now = new Date()
) {
  const state = await loadTimerState();
  const target = findTarget(state, targetId);
  if (!target) return { ok: false, status: "not-selected" };

  const validationError = validateScheduleSettings(settings);
  if (validationError) {
    return { ok: false, status: "invalid-schedule", error: validationError };
  }

  const schedule = normalizeSettings(settings);
  await saveTimerState({
    ...state,
    targets: state.targets.map((candidate) =>
      candidate.targetId === target.targetId ? { ...candidate, schedule } : candidate
    )
  });
  await reconcile(reason, now);
  return { ok: true, status: "updated", schedule };
}

export async function setTabControl(
  targetId,
  enabled,
  reason = "tab-control-updated",
  now = new Date()
) {
  const state = await loadTimerState();
  const target = findTarget(state, targetId);
  if (!target) return { ok: false, status: "not-selected" };
  if (typeof enabled !== "boolean") return { ok: false, status: "invalid-control-state" };

  await saveTimerState({
    ...state,
    targets: state.targets.map((candidate) =>
      candidate.targetId === target.targetId ? { ...candidate, enabled } : candidate
    )
  });
  const result = await reconcile(reason, now);
  return { ...result, status: "updated", enabled };
}

export async function removeTab(targetId, reason = "tab-removed") {
  const state = await loadTimerState();
  const target = findTarget(state, targetId);
  if (!target) return { ok: false, status: "not-selected" };

  const tab = target.status === "closed" ? null : await getTab(target.tabId);
  if (isSleepUrl(tab?.url) && isSupportedUrl(target.originalUrl)) {
    await chrome.tabs.update(target.tabId, { url: target.originalUrl });
  }

  const updated = await saveTimerState({
    ...state,
    targets: state.targets.filter((candidate) => candidate.targetId !== target.targetId)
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

chrome.tabs.onCreated.addListener((tab) => {
  void reconnectTab(tab, "tab-created");
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    void reconnectTab(tab, "tab-reopened");
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void markTabClosed(tabId);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  let operation;
  if (message?.type === "RECONCILE") operation = reconcile("popup");
  if (message?.type === "ADD_TAB") operation = addTab(message.tab);
  if (message?.type === "REMOVE_TAB") {
    operation = removeTab(message.targetId ?? message.tabId);
  }
  if (message?.type === "UPDATE_TAB_SCHEDULE") {
    operation = updateTabSchedule(message.targetId ?? message.tabId, message.schedule);
  }
  if (message?.type === "SET_TAB_CONTROL") {
    operation = setTabControl(message.targetId ?? message.tabId, message.enabled);
  }
  if (message?.type === "TOGGLE_TIMER") operation = toggleTimer();
  if (!operation) return false;

  operation.then(sendResponse, (error) =>
    sendResponse({ ok: false, status: "error", error: error.message })
  );
  return true;
});

void ensureAlarm();
void reconcile("service-worker-start");
