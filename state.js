export const STATE_KEY = "target";

function normalizeTarget(value) {
  if (!Number.isInteger(value?.tabId)) return null;
  const { enabled: _legacyEnabled, targets: _legacyTargets, ...target } = value;
  return {
    ...target,
    title:
      typeof target.title === "string" && target.title.trim()
        ? target.title.trim()
        : "Selected tab",
    sleeping: Boolean(target.sleeping),
    status: typeof target.status === "string" ? target.status : "awake"
  };
}

export function normalizeTimerState(value) {
  const sourceTargets = Array.isArray(value?.targets) ? value.targets : [value];
  const seenTabIds = new Set();
  const targets = sourceTargets
    .map(normalizeTarget)
    .filter((target) => {
      if (!target || seenTabIds.has(target.tabId)) return false;
      seenTabIds.add(target.tabId);
      return true;
    });

  return {
    enabled: value?.enabled !== false,
    targets
  };
}

export async function loadTimerState() {
  const result = await chrome.storage.local.get(STATE_KEY);
  return normalizeTimerState(result[STATE_KEY]);
}

export async function saveTimerState(state) {
  const normalized = normalizeTimerState(state);
  await chrome.storage.local.set({ [STATE_KEY]: normalized });
  return normalized;
}
