import { getDaysInMonth } from "@handijitcom/date";

// Reading and writing a calendar day. The calendar itself (month lengths, leap years, adding
// days, the weekday) is @handijitcom/date's; this only takes `YYYY-MM-DD` apart and puts it
// together.

type DayParts = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
};

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The parts of a day already known to be valid. */
const partsOf = (iso: string): DayParts => {
  const [, year, month, day] = DAY_PATTERN.exec(iso) as RegExpExecArray;
  return { year: Number(year), month: Number(month), day: Number(day) };
};

const pad = (value: number, width: number): string =>
  String(value).padStart(width, "0");

/** `YYYY-MM-DD` of parts already known to be valid. */
const isoOf = ({ year, month, day }: DayParts): string =>
  `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;

/** Whether `value` is a real calendar day written as `YYYY-MM-DD`, years 1 to 9999. */
const isCalendarDay = (value: unknown): value is string => {
  if (typeof value !== "string" || !DAY_PATTERN.test(value)) return false;
  const { year, month, day } = partsOf(value);
  return (
    year >= 1 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= getDaysInMonth(year, month)
  );
};

export { isCalendarDay, isoOf, partsOf };
