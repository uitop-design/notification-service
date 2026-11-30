export interface QuietHours {
  start: string;
  end: string;
  timezone: string;
}

const MINUTES_PER_DAY = 24 * 60;

export function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

function toMinutes(hhmm: string): number {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Minutes since local midnight (with seconds as a fraction) in the given time zone. */
export function localMinutes(at: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return part('hour') * 60 + part('minute') + part('second') / 60;
}

/**
 * How long to hold a message so it lands after the recipient's quiet hours.
 * Returns 0 outside the window. Windows may wrap midnight (22:00 -> 07:00).
 */
export function quietHoursDelayMs(at: Date, quietHours: QuietHours): number {
  const start = toMinutes(quietHours.start);
  const end = toMinutes(quietHours.end);
  if (start === end) return 0;

  const now = localMinutes(at, quietHours.timezone);
  const inside = start < end ? now >= start && now < end : now >= start || now < end;
  if (!inside) return 0;

  const minutesLeft = (end - now + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return Math.ceil(minutesLeft * 60_000);
}
