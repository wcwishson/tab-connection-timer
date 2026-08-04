export const TIME_ZONE = "Asia/Shanghai";
export const CONNECTION_MODES = Object.freeze({
  CONNECT: "connect",
  DISCONNECT: "disconnect"
});

export const WEEKDAYS = Object.freeze([
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun"
]);

const DEFAULT_WINDOW_DAYS = Object.freeze(WEEKDAYS.slice(0, 5));

export const DEFAULT_SETTINGS = Object.freeze({
  startTime: "08:00",
  endTime: "20:00",
  windowDays: DEFAULT_WINDOW_DAYS,
  connectionMode: CONNECTION_MODES.CONNECT
});

const formatterCache = new Map();
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function isValidTime(value) {
  return typeof value === "string" && TIME_PATTERN.test(value);
}

function isValidConnectionMode(value) {
  return value === CONNECTION_MODES.CONNECT || value === CONNECTION_MODES.DISCONNECT;
}

function isValidWindowDays(value) {
  return Array.isArray(value) && value.every((day) => WEEKDAYS.includes(day));
}

function normalizeWindowDays(settings) {
  if (Array.isArray(settings?.windowDays)) {
    return WEEKDAYS.filter((day) => settings.windowDays.includes(day));
  }

  if (typeof settings?.pauseWeekends === "boolean") {
    return settings.pauseWeekends ? [...DEFAULT_WINDOW_DAYS] : [...WEEKDAYS];
  }

  return [...DEFAULT_WINDOW_DAYS];
}

function timeToMinutes(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function validateScheduleSettings(settings) {
  if (!isValidTime(settings?.startTime) || !isValidTime(settings?.endTime)) {
    return "Enter a valid start and end time.";
  }
  if (settings?.connectionMode !== undefined && !isValidConnectionMode(settings.connectionMode)) {
    return "Choose a valid window behavior.";
  }
  if (settings?.windowDays !== undefined && !isValidWindowDays(settings.windowDays)) {
    return "Choose valid days for the window.";
  }
  if (settings.startTime === settings.endTime) {
    return "Start and end times must be different.";
  }
  return null;
}

export function normalizeSettings(settings = {}) {
  const normalized = {
    startTime: isValidTime(settings?.startTime) ? settings.startTime : DEFAULT_SETTINGS.startTime,
    endTime: isValidTime(settings?.endTime) ? settings.endTime : DEFAULT_SETTINGS.endTime,
    windowDays: normalizeWindowDays(settings),
    connectionMode: isValidConnectionMode(settings?.connectionMode)
      ? settings.connectionMode
      : DEFAULT_SETTINGS.connectionMode
  };

  if (normalized.startTime === normalized.endTime) {
    normalized.startTime = DEFAULT_SETTINGS.startTime;
    normalized.endTime = DEFAULT_SETTINGS.endTime;
  }
  return normalized;
}

function getFormatter(timeZone) {
  if (!formatterCache.has(timeZone)) {
    formatterCache.set(
      timeZone,
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23"
      })
    );
  }
  return formatterCache.get(timeZone);
}

export function getScheduleState(
  date = new Date(),
  settings = DEFAULT_SETTINGS,
  timeZone = TIME_ZONE
) {
  const schedule = normalizeSettings(settings);
  const parts = Object.fromEntries(
    getFormatter(timeZone)
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );
  const minutes = Number(parts.hour) * 60 + Number(parts.minute);
  const startMinutes = timeToMinutes(schedule.startTime);
  const endMinutes = timeToMinutes(schedule.endTime);
  const inWindow =
    startMinutes < endMinutes
      ? minutes >= startMinutes && minutes < endMinutes
      : minutes >= startMinutes || minutes < endMinutes;
  const windowApplies = schedule.windowDays.includes(parts.weekday);
  const sleeping = windowApplies
    ? schedule.connectionMode === CONNECTION_MODES.DISCONNECT
      ? inWindow
      : !inWindow
    : schedule.connectionMode === CONNECTION_MODES.CONNECT;

  return {
    sleeping,
    weekday: parts.weekday,
    time: `${parts.hour}:${parts.minute}:${parts.second}`,
    timeZone,
    settings: schedule
  };
}

export function formatScheduleState(
  date = new Date(),
  settings = DEFAULT_SETTINGS,
  timeZone = TIME_ZONE
) {
  const state = getScheduleState(date, settings, timeZone);
  return `${state.weekday} ${state.time} (${state.timeZone})`;
}
