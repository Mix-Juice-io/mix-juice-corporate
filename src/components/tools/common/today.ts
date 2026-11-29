// "Today" for the free tools is always the date in Japan, whatever the
// visitor's own time zone, since the tools follow Japanese rules.

/** Today in Japan for printed results, e.g. "2026年11月30日". */
export function todayInJapan(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(now)
}

/** Today in Japan as yyyy-mm-dd, the value format of a date input. */
export function isoTodayInJapan(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}
