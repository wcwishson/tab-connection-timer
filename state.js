import { DEFAULT_SETTINGS, normalizeSettings } from "./schedule.js";

export const STATE_KEY = "target";
const LEGACY_SETTINGS_KEY = "settings";

function normalizeTarget(value, fallbackSchedule = DEFAULT_SETTINGS, hasPerTargetState = true) {
  const tabId = Number.isInteger(value?.tabId) ? value.tabId : null;
  const targetId =
    typeof value?.targetId === "string" && value.targetId.trim()
      ? value.targetId.trim()
      : tabId !== null
        ? `legacy-${tabId}`
        : null;
  if (!targetId) return null;

  const { enabled: _legacyEnabled, targets: _legacyTargets, ...target } = value;
  const closed = tabId === null || target.status === "closed";
  return {
    ...target,
    targetId,
    enabled: hasPerTargetState ? value?.enabled !== false : true,
    tabId: closed ? null : tabId,
    windowId: closed || !Number.isInteger(target.windowId) ? null : target.windowId,
    title:
      typeof target.title === "string" && target.title.trim()
        ? target.title.trim()
        : "Selected tab",
    sleeping: Boolean(target.sleeping),
    status: closed ? "closed" : typeof target.status === "string" ? target.status : "awake",
    schedule: normalizeSettings(target.schedule ?? fallbackSchedule)
  };
}

export function normalizeTimerState(value, fallbackSchedule = DEFAULT_SETTINGS) {
  const hasPerTargetState = Array.isArray(value?.targets);
  const sourceTargets = hasPerTargetState ? value.targets : [value];
  const seenTargetIds = new Set();
  const targets = sourceTargets
    .map((target) => normalizeTarget(target, fallbackSchedule, hasPerTargetState))
    .filter((target) => {
      if (!target || seenTargetIds.has(target.targetId)) return false;
      seenTargetIds.add(target.targetId);
      return true;
    });

  return {
    enabled: value?.enabled !== false,
    targets
  };
}

export async function loadTimerState() {
  const result = await chrome.storage.local.get([STATE_KEY, LEGACY_SETTINGS_KEY]);
  return normalizeTimerState(result[STATE_KEY], result[LEGACY_SETTINGS_KEY]);
}

export async function saveTimerState(state) {
  const normalized = normalizeTimerState(state);
  await chrome.storage.local.set({ [STATE_KEY]: normalized });
  return normalized;
}
