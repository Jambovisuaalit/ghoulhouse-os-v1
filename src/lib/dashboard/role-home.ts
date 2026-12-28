import type { Permission } from "@/lib/auth/authorization";

export const roleHomes = [
  { id: "management", title: "Johdon työpöytä", label: "Johto", permission: "management.read" },
  { id: "accounts", title: "Asiakkuuksien työpöytä", label: "Asiakkuudet", permission: "accounts.read" },
  { id: "sales", title: "Myynnin työpöytä", label: "Myynti", permission: "sales.read" },
] as const satisfies readonly { id: string; title: string; label: string; permission: Permission }[];

export type RoleHome = (typeof roleHomes)[number]["id"];

export function permittedRoleHomes(permissions: readonly Permission[]) {
  return roleHomes.filter((role) => permissions.includes(role.permission));
}

const helsinki = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function localAsUtc(instant: Date) {
  const values = Object.fromEntries(helsinki.formatToParts(instant).map((part) => [part.type, Number(part.value)]));
  return Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute, values.second);
}

// Convert local calendar midnight to UTC; recalculate offset separately for each boundary (DST).
function localMidnight(calendarDate: number) {
  let instant = calendarDate;
  for (let i = 0; i < 3; i++) instant += calendarDate - localAsUtc(new Date(instant));
  return new Date(instant).toISOString();
}

export function helsinkiDay(now: Date) {
  const date = new Date(localAsUtc(now));
  const calendarDay = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return {
    start: localMidnight(calendarDay),
    end: localMidnight(calendarDay + 86_400_000),
    label: new Intl.DateTimeFormat("fi-FI", { dateStyle: "full", timeZone: "Europe/Helsinki" }).format(now),
  };
}

// Upcoming seven local calendar dates, including today. Never assume a fixed 24-hour day.
export function helsinkiWorkWindow(now: Date) {
  const local = new Date(localAsUtc(now));
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return {
    start: localMidnight(midnight),
    end: localMidnight(midnight + 7 * 86_400_000),
    day: new Date(midnight).toISOString().slice(0, 10),
  };
}

// The personal operations workspace is presentation only, derived from verified permissions.
export function isFocusedOperations(permissions: readonly Permission[]) {
  return (
    permissions.includes("management.read") &&
    permissions.includes("management.write") &&
    !permissions.includes("sales.read") &&
    !permissions.includes("accounts.read")
  );
}

export function helsinkiWeekWindow(now: Date) {
  const local = new Date(localAsUtc(now));
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const monday = midnight - ((local.getUTCDay() + 6) % 7) * 86_400_000;
  return {
    start: localMidnight(monday),
    end: localMidnight(monday + 7 * 86_400_000),
    day: new Date(monday).toISOString().slice(0, 10),
  };
}
