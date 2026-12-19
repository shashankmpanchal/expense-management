// Pure month helpers (no database, no dependencies). Months are strings like "2026-12".

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DEFAULT_TIMEZONE = 'Asia/Kolkata';
const MAX_MONTHS_PER_RUN = 120; // safety net against runaway loops

const isMonth = (v) => typeof v === 'string' && MONTH_RE.test(v);

function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

const nextMonth = (month) => addMonths(month, 1);

// The 1st of the month at 00:00 UTC (expenses store their date this way).
function firstOfMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1));
}

// Time zone used to decide "which month is it now" and when the cron job fires.
// Set APP_TIMEZONE in .env (for example "Asia/Kolkata" or "UTC").
function getTimezone() {
  const tz = process.env.APP_TIMEZONE || DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
}

// Current month ("YYYY-MM") as seen in the given time zone.
function currentMonthIn(timeZone, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year').value;
  const month = parts.find((p) => p.type === 'month').value;
  return `${year}-${month}`;
}

// Which months still need an expense for this recurring item?
// Starts after the last generated month (or at startMonth), stops at endMonth or the current month.
function monthsToGenerate({ startMonth, endMonth, lastGeneratedMonth }, currentMonth) {
  let month = lastGeneratedMonth ? nextMonth(lastGeneratedMonth) : startMonth;
  if (month < startMonth) month = startMonth;
  const last = endMonth && endMonth < currentMonth ? endMonth : currentMonth;

  const out = [];
  while (month <= last && out.length < MAX_MONTHS_PER_RUN) {
    out.push(month);
    month = nextMonth(month);
  }
  return out;
}

module.exports = {
  isMonth,
  addMonths,
  nextMonth,
  firstOfMonth,
  getTimezone,
  currentMonthIn,
  monthsToGenerate,
};
