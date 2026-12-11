import {
  addDays,
  daysBetween,
  getDaysInMonth,
  getIsoWeekday,
} from "@handijitcom/date";

import type { Day, RuntimeScalar } from "../helpers/runtime.helper";
import { fromScaled } from "../helpers/rational.helper";
import { fail } from "../helpers/issue.helper";
import { TEXTS } from "../constants/texts.constants";
import { integerArgument, strict } from "./builtin";
import type { Builtin, Call } from "./builtin";
import { isoOf, partsOf } from "../helpers/calendar.helper";

// The calendar is @handijitcom/date's (day arithmetic has one owner): adding days, the days
// between two days, month lengths and the weekday all come from there.

const FIRST_YEAR = 1n;
const LAST_YEAR = 9999n;
// More days than lie between 0001-01-01 and 9999-12-31; past it no step can land in range.
const DAY_SPAN = 3_652_059n;

const day = (value: RuntimeScalar): string => (value as Day).day;

const wrap = (iso: string): Day => ({ day: iso });

const integer = (value: number): RuntimeScalar => fromScaled(value, 0);

const outOfRange = (call: Call): never =>
  fail("out-of-range", TEXTS.dateRange(), call.start, call.end);

const TODAY: Builtin = strict({
  name: "BUGÜN",
  signature: "BUGÜN()",
  summary: "Firmanın saat dilimine göre bugünün tarihini verir.",
  parameters: [],
  result: "date",
  usesToday: true,
  compute: (_args, _call, { today }) => wrap(today),
});

const DATE: Builtin = strict({
  name: "TARİH",
  signature: "TARİH(yıl; ay; gün)",
  summary: "Yıl, ay ve günden bir tarih yapar: TARİH(2026; 11; 12).",
  parameters: ["number", "number", "number"],
  result: "date",
  compute: (args, call) => {
    const year = integerArgument("TARİH", call, args, 0);
    const month = integerArgument("TARİH", call, args, 1);
    const dayOfMonth = integerArgument("TARİH", call, args, 2);
    if (year < FIRST_YEAR || year > LAST_YEAR) outOfRange(call);
    const parts = {
      year: Number(year),
      month: Number(month),
      day: Number(dayOfMonth),
    };
    if (
      month < 1n ||
      month > 12n ||
      dayOfMonth < 1n ||
      dayOfMonth > BigInt(getDaysInMonth(parts.year, parts.month))
    ) {
      fail(
        "invalid-date",
        TEXTS.invalidDate(String(year), String(month), String(dayOfMonth)),
        call.start,
        call.end
      );
    }
    return wrap(isoOf(parts));
  },
});

const part = (
  name: string,
  summary: string,
  pick: "year" | "month" | "day"
): Builtin =>
  strict({
    name,
    signature: `${name}(tarih)`,
    summary,
    parameters: ["date"],
    result: "number",
    compute: ([value]) => integer(partsOf(day(value as RuntimeScalar))[pick]),
  });

const YEAR = part("YIL", "Tarihin yılını verir.", "year");
const MONTH = part(
  "AY",
  "Tarihin ayını verir: 1 (Ocak) ile 12 (Aralık) arası.",
  "month"
);
const DAY_OF_MONTH = part(
  "GÜN",
  "Tarihin ayın kaçıncı günü olduğunu verir.",
  "day"
);

const ADD_DAYS: Builtin = strict({
  name: "GÜNEKLE",
  signature: "GÜNEKLE(tarih; gün)",
  summary: "Tarihe gün ekler; eksi gün geriye gider.",
  parameters: ["date", "number"],
  result: "date",
  compute: (args, call) => {
    const days = integerArgument("GÜNEKLE", call, args, 1);
    if (days > DAY_SPAN || days < -DAY_SPAN) outOfRange(call);
    try {
      return wrap(addDays(day(args[0] as RuntimeScalar), Number(days)));
    } catch {
      // date's RangeError: the day left the years 0001 to 9999.
      return outOfRange(call);
    }
  },
});

const ADD_MONTHS: Builtin = strict({
  name: "AYEKLE",
  signature: "AYEKLE(tarih; ay)",
  summary:
    "Tarihe ay ekler; eksi ay geriye gider. Gün yeni ayda yoksa ayın son günü olur: AYEKLE(TARİH(2026; 1; 31); 1) = TARİH(2026; 2; 28).",
  parameters: ["date", "number"],
  result: "date",
  compute: (args, call) => {
    const months = integerArgument("AYEKLE", call, args, 1);
    const start = partsOf(day(args[0] as RuntimeScalar));
    const index = BigInt(start.year) * 12n + BigInt(start.month - 1) + months;
    const year = index / 12n;
    if (index < 12n || year > LAST_YEAR) outOfRange(call);
    const month = Number(index % 12n) + 1;
    const length = getDaysInMonth(Number(year), month);
    return wrap(
      isoOf({ year: Number(year), month, day: Math.min(start.day, length) })
    );
  },
});

const END_OF_MONTH: Builtin = strict({
  name: "AYSONU",
  signature: "AYSONU(tarih)",
  summary: "Tarihin içinde bulunduğu ayın son gününü verir.",
  parameters: ["date"],
  result: "date",
  compute: ([value]) => {
    const { year, month } = partsOf(day(value as RuntimeScalar));
    return wrap(isoOf({ year, month, day: getDaysInMonth(year, month) }));
  },
});

const DAYS_BETWEEN: Builtin = strict({
  name: "GÜNFARKI",
  signature: "GÜNFARKI(başlangıç; bitiş)",
  summary: "İki tarih arasındaki gün sayısını verir; bitiş önceyse eksi çıkar.",
  parameters: ["date", "date"],
  result: "number",
  compute: ([from, to]) =>
    integer(daysBetween(day(from as RuntimeScalar), day(to as RuntimeScalar))),
});

const WEEKDAY: Builtin = strict({
  name: "HAFTANINGÜNÜ",
  signature: "HAFTANINGÜNÜ(tarih)",
  summary: "Haftanın gününü verir: 1 Pazartesi, 7 Pazar.",
  parameters: ["date"],
  result: "number",
  compute: ([value]) => integer(getIsoWeekday(day(value as RuntimeScalar))),
});

export const DATE_FUNCTIONS: readonly Builtin[] = [
  TODAY,
  DATE,
  YEAR,
  MONTH,
  DAY_OF_MONTH,
  ADD_DAYS,
  ADD_MONTHS,
  END_OF_MONTH,
  DAYS_BETWEEN,
  WEEKDAY,
];
