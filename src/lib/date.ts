export const IST_TIMEZONE = "Asia/Kolkata" as const;

type DateInput = Date | string | number;

export type RecurrenceRule = "DAILY" | "WEEKDAYS" | "WEEKLY" | "MONTHLY";

function toDate(input: DateInput = new Date()): Date {
  return input instanceof Date ? input : new Date(input);
}

/** Returns the current instant as a UTC Date object. */
export function nowUTC(): Date {
  return new Date();
}

/** Converts any DateInput into a canonical UTC ISO-8601 timestamp string. */
export function toUTCISOString(input: DateInput = new Date()): string {
  return toDate(input).toISOString();
}

/** Formats a date in Asia/Kolkata (IST), e.g. "Tuesday, 15 Dec 2026". */
export function formatISTDate(input: DateInput = new Date()): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(toDate(input));
}

/** Formats a compact date in Asia/Kolkata (IST), e.g. "15 Dec 2026". */
export function formatISTShortDate(input: DateInput = new Date()): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(toDate(input));
}

/** Formats a YYYY-MM-DD IST date key into a readable short label, e.g. "16 Dec". */
export function formatISTDateKeyLabel(
  dateKey: string,
  includeYear = false,
): string {
  const [y, m, d] = dateKey.split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m || !d) return dateKey;
  // Use midday UTC so it stays on the exact same calendar date in IST
  const safeDate = new Date(Date.UTC(y, m - 1, d, 6, 30, 0));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
  }).format(safeDate);
}

/** Formats a YYYY-MM-DD IST date key with weekday, e.g. "Wed, 16 Dec 2026". */
export function formatISTDateKeyFull(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m || !d) return dateKey;
  const safeDate = new Date(Date.UTC(y, m - 1, d, 6, 30, 0));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(safeDate);
}

/** Formats the time in Asia/Kolkata (IST), e.g. "11:54 PM". */
export function formatISTTime(input: DateInput = new Date()): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(toDate(input));
}

/** Formats full date and time in IST, e.g. "15 Dec 2026, 11:54 PM IST". */
export function formatISTDateTime(input: DateInput = new Date()): string {
  const formatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(toDate(input));
  return `${formatted} IST`;
}

/** Returns the YYYY-MM-DD calendar date key anchored to Asia/Kolkata (IST). */
export function getISTDateKey(input: DateInput = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(toDate(input));
}

/** Returns the current hour (0-23) in Asia/Kolkata (IST). */
export function getISTHour(input: DateInput = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    hour12: false,
  }).formatToParts(toDate(input));

  const hourPart = parts.find((part) => part.type === "hour")?.value ?? "0";
  const parsed = Number.parseInt(hourPart, 10);
  return parsed === 24 ? 0 : parsed;
}

/** Returns the current minute of the day (0-1439) in Asia/Kolkata (IST). */
export function getISTCurrentMinute(input: DateInput = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(toDate(input));

  const hourRaw = Number.parseInt(
    parts.find((p) => p.type === "hour")?.value ?? "0",
    10,
  );
  const minuteRaw = Number.parseInt(
    parts.find((p) => p.type === "minute")?.value ?? "0",
    10,
  );
  const hour = hourRaw === 24 ? 0 : hourRaw;
  return hour * 60 + minuteRaw;
}

/** Returns a calm, time-of-day greeting anchored to Asia/Kolkata (IST). */
export function getISTGreeting(
  input: DateInput = new Date(),
): "Late night focus" | "Good morning" | "Good afternoon" | "Good evening" {
  const hour = getISTHour(input);
  if (hour >= 0 && hour < 5) return "Late night focus";
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

function parseDateKeyUTC(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m || !d) {
    throw new Error(`Invalid YYYY-MM-DD date key: ${dateKey}`);
  }
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUTCDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Adds deltaDays to an IST YYYY-MM-DD calendar date key without timezone drift. */
export function addDaysToISTDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKeyUTC(dateKey);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatUTCDateKey(dt);
}

/** Advances an IST YYYY-MM-DD date key to the next Mon-Fri weekday. */
export function getNextWeekdayDateKey(dateKey: string): string {
  const dt = parseDateKeyUTC(dateKey);
  const dayOfWeek = dt.getUTCDay(); // 0=Sun .. 6=Sat
  const offset = dayOfWeek === 5 ? 3 : dayOfWeek === 6 ? 2 : 1;
  dt.setUTCDate(dt.getUTCDate() + offset);
  return formatUTCDateKey(dt);
}

/** Adds 1 calendar month to an IST YYYY-MM-DD key, clamping to month-end if needed. */
export function addMonthToISTDateKey(dateKey: string): string {
  const dt = parseDateKeyUTC(dateKey);
  const targetDay = dt.getUTCDate();
  const targetMonth = dt.getUTCMonth() + 1;
  const targetYear = dt.getUTCFullYear();

  const nextMonthFirst = new Date(Date.UTC(targetYear, targetMonth, 1));
  const lastDayOfNextMonth = new Date(
    Date.UTC(nextMonthFirst.getUTCFullYear(), nextMonthFirst.getUTCMonth() + 1, 0),
  ).getUTCDate();

  nextMonthFirst.setUTCDate(Math.min(targetDay, lastDayOfNextMonth));
  return formatUTCDateKey(nextMonthFirst);
}

/** Computes the next dueDate (YYYY-MM-DD in IST) for a completed recurring task. */
export function getNextRecurrenceDateKey(
  baseDateKey: string | null | undefined,
  rule: RecurrenceRule,
): string {
  const anchor = baseDateKey ?? getISTDateKey();
  switch (rule) {
    case "DAILY":
      return addDaysToISTDateKey(anchor, 1);
    case "WEEKDAYS":
      return getNextWeekdayDateKey(anchor);
    case "WEEKLY":
      return addDaysToISTDateKey(anchor, 7);
    case "MONTHLY":
      return addMonthToISTDateKey(anchor);
  }
}

/** Formats minutes from midnight (0-1440) as 24h "HH:MM" (e.g. 540 -> "09:00"). */
export function formatMinutesTo24h(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

/** Formats minutes from midnight (0-1440) as compact 12h time (e.g. 540 -> "9:00 AM"). */
export function formatMinutesTo12h(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(totalMinutes)));
  if (clamped === 1440) return "12:00 AM";
  const hours24 = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, "0")} ${period}`;
}

/** Parses "HH:MM" (00:00-23:59, or 24:00) into integer minutes (0-1440). */
export function parse24hToMinutes(timeStr: string): number {
  const [hStr, mStr] = timeStr.split(":");
  const h = Number.parseInt(hStr ?? "0", 10);
  const m = Number.parseInt(mStr ?? "0", 10);
  return h * 60 + m;
}

/** Formats block duration in human-readable form, e.g. 90 -> "1h 30m". */
export function formatDurationMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(total / 60);
  const mins = total % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

/** Returns the last `count` IST YYYY-MM-DD keys ordered oldest -> newest. */
export function getLastNDatesIST(
  count: number,
  endDateKey: string = getISTDateKey(),
): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(addDaysToISTDateKey(endDateKey, -i));
  }
  return keys;
}

/** Returns calendar day difference (targetDateKey - fromDateKey) in IST. */
export function getISTDaysUntil(
  targetDateKey: string,
  fromDateKey: string = getISTDateKey(),
): number {
  const target = parseDateKeyUTC(targetDateKey);
  const from = parseDateKeyUTC(fromDateKey);
  return Math.round((target.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

/** Returns Monday-start week key (YYYY-MM-DD) for an IST date key. */
export function getISTWeekKey(dateKey: string): string {
  const dt = parseDateKeyUTC(dateKey);
  const day = dt.getUTCDay(); // 0=Sun .. 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return formatUTCDateKey(dt);
}

/** Returns the 7-day Monday..Sunday IST week range containing `dateKey`. */
export function getISTWeekRange(dateKey: string): {
  startKey: string;
  endKey: string;
  days: string[];
} {
  const startKey = getISTWeekKey(dateKey);
  const days = Array.from({ length: 7 }, (_, i) =>
    addDaysToISTDateKey(startKey, i),
  );
  return {
    startKey,
    endKey: days[6]!,
    days,
  };
}

/** Returns YYYY-MM month key for an IST date key. */
export function getISTMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

/** Adds deltaMonths to a YYYY-MM key. */
export function addMonthsToMonthKey(
  monthKey: string,
  deltaMonths: number,
): string {
  const [y, m] = monthKey.split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m) return monthKey;
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  const outY = dt.getUTCFullYear();
  const outM = String(dt.getUTCMonth() + 1).padStart(2, "0");
  return `${outY}-${outM}`;
}

export interface CalendarMonthCell {
  dateKey: string;
  inCurrentMonth: boolean;
  dayNumber: number;
}

/** Returns a 6-week (or 5-week) Monday-first grid for a YYYY-MM month in IST. */
export function getISTMonthGrid(monthKey: string): {
  monthKey: string;
  label: string;
  startKey: string;
  endKey: string;
  cells: CalendarMonthCell[];
} {
  const [y, m] = monthKey.split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m) {
    throw new Error(`Invalid YYYY-MM month key: ${monthKey}`);
  }
  const firstOfMonth = new Date(Date.UTC(y, m - 1, 1));
  const firstDateKey = formatUTCDateKey(firstOfMonth);
  const firstDayOfWeek = firstOfMonth.getUTCDay(); // 0=Sun..6=Sat
  const leadingPadding = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;

  const lastOfMonth = new Date(Date.UTC(y, m, 0));
  const daysInMonth = lastOfMonth.getUTCDate();
  const totalNeeded = leadingPadding + daysInMonth;
  const totalCells = Math.ceil(totalNeeded / 7) * 7;

  const gridStartKey = addDaysToISTDateKey(firstDateKey, -leadingPadding);
  const cells: CalendarMonthCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const dateKey = addDaysToISTDateKey(gridStartKey, i);
    const inCurrentMonth = dateKey.startsWith(monthKey);
    const dayNumber = Number.parseInt(dateKey.slice(8, 10), 10);
    cells.push({ dateKey, inCurrentMonth, dayNumber });
  }

  const label = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, 15, 6, 30, 0)));

  return {
    monthKey,
    label,
    startKey: cells[0]!.dateKey,
    endKey: cells[cells.length - 1]!.dateKey,
    cells,
  };
}

/** Returns a short weekday label (e.g. "Mon") for an IST YYYY-MM-DD key. */
export function getISTWeekdayShort(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m || !d) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "short",
  }).format(new Date(Date.UTC(y, m - 1, d, 6, 30, 0)));
}

/** Adds `months` calendar months to an IST YYYY-MM-DD key, clamping to month-end. */
export function addMonthsToISTDateKey(
  dateKey: string,
  months: number,
): string {
  const dt = parseDateKeyUTC(dateKey);
  const targetDay = dt.getUTCDate();
  const baseMonthIndex = dt.getUTCMonth() + months;
  const targetYear = dt.getUTCFullYear();

  const firstOfTargetMonth = new Date(Date.UTC(targetYear, baseMonthIndex, 1));
  const lastDay = new Date(
    Date.UTC(
      firstOfTargetMonth.getUTCFullYear(),
      firstOfTargetMonth.getUTCMonth() + 1,
      0,
    ),
  ).getUTCDate();

  firstOfTargetMonth.setUTCDate(Math.min(targetDay, lastDay));
  return formatUTCDateKey(firstOfTargetMonth);
}

/** Returns start/end YYYY-MM-DD keys, daysInMonth, and formatted label for a YYYY-MM month in IST. */
export function getMonthDateRangeIST(monthKey: string): {
  monthKey: string;
  startKey: string;
  endKey: string;
  daysInMonth: number;
  label: string;
  shortLabel: string;
} {
  const [y, m] = monthKey.split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m) {
    throw new Error(`Invalid YYYY-MM month key: ${monthKey}`);
  }
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const startKey = `${monthKey}-01`;
  const endKey = `${monthKey}-${String(daysInMonth).padStart(2, "0")}`;
  const sampleDate = new Date(Date.UTC(y, m - 1, 15, 6, 30, 0));

  const label = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    month: "long",
    year: "numeric",
  }).format(sampleDate);

  const shortLabel = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    month: "short",
    year: "numeric",
  }).format(sampleDate);

  return {
    monthKey,
    startKey,
    endKey,
    daysInMonth,
    label,
    shortLabel,
  };
}


