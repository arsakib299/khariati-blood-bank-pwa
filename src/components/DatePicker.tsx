"use client";

import { useState } from "react";
import { addDays, toISO, todayISO } from "@/lib/data";
import { fmtDate, num, useI18n } from "@/lib/i18n";
import { IconCalendar, IconX } from "./Icons";
import { Sheet } from "./ui";

const WEEK_BN = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"];
const WEEK_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type Quick = "today" | "tomorrow" | "dayAfter" | "yesterday";

/** Tap → a real calendar opens. Dates outside min/max cannot be chosen. */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  quick = [],
  placeholder,
  clearable,
  title,
}: {
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  quick?: Quick[];
  placeholder?: string;
  clearable?: boolean;
  title?: string;
}) {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => (value || todayISO()).slice(0, 7)); // YYYY-MM

  const today = todayISO();
  const quickDates: Record<Quick, { iso: string; label: string }> = {
    yesterday: { iso: addDays(today, -1), label: bn ? "গতকাল" : "Yesterday" },
    today: { iso: today, label: bn ? "আজ" : "Today" },
    tomorrow: { iso: addDays(today, 1), label: bn ? "আগামীকাল" : "Tomorrow" },
    dayAfter: { iso: addDays(today, 2), label: bn ? "পরশু" : "Day after" },
  };
  const allowed = (iso: string) => (!min || iso >= min) && (!max || iso <= max);

  const [y, m] = view.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const daysInMonth = new Date(y, m, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: first.getDay() }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toISO(new Date(y, m - 1, i + 1))),
  ];
  const monthNames = Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat(bn ? "bn-BD" : "en-GB", { month: "long" }).format(new Date(2026, i, 1)),
  );
  // Years to choose from: limited by min/max; past-only pickers go back 40 years
  const thisYear = Number(today.slice(0, 4));
  const yMin = min ? Number(min.slice(0, 4)) : thisYear - 40;
  const yMax = max ? Number(max.slice(0, 4)) : thisYear + 2;
  const years = Array.from({ length: yMax - yMin + 1 }, (_, i) => yMax - i);
  const shift = (n: number) => setView(toISO(new Date(y, m - 1 + n, 1)).slice(0, 7));
  const canPrev = !min || toISO(new Date(y, m - 1, 0)) >= min;
  const canNext = !max || toISO(new Date(y, m, 1)) <= max;

  const pick = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  const quickLabel = (Object.values(quickDates).find((q) => q.iso === value) ?? null)?.label;

  return (
    <>
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setView((value || today).slice(0, 7));
            setOpen(true);
          }}
          className="input flex items-center gap-2.5 text-left"
        >
          <IconCalendar size={19} className="shrink-0 text-blood" />
          <span className={`flex-1 truncate ${value ? "font-medium" : "text-muted/70"}`}>
            {value ? `${fmtDate(value, lang)}${quickLabel ? ` (${quickLabel})` : ""}` : placeholder || (bn ? "তারিখ বেছে নিন" : "Choose a date")}
          </span>
        </button>
        {clearable && value && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label={bn ? "মুছুন" : "Clear"}
            className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-paper"
          >
            <IconX size={16} />
          </button>
        )}
      </div>
      {quick.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {quick.map((q) => (
            <button
              type="button"
              key={q}
              onClick={() => onChange(quickDates[q].iso)}
              className={`chip text-[13px] ${value === quickDates[q].iso ? "chip-on" : ""}`}
            >
              {quickDates[q].label}
            </button>
          ))}
        </div>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title={title || (bn ? "তারিখ বেছে নিন" : "Choose a date")}>
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => shift(-1)}
              disabled={!canPrev}
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-lg disabled:opacity-30"
              aria-label="previous month"
            >
              ‹
            </button>
            {/* Jump straight to any month / year */}
            <div className="flex gap-1.5">
              <select
                aria-label={bn ? "মাস" : "Month"}
                value={m}
                onChange={(e) => setView(toISO(new Date(y, Number(e.target.value) - 1, 1)).slice(0, 7))}
                className="rounded-xl border border-line bg-white px-2.5 py-2 text-[15px] font-bold outline-none focus:border-blood"
              >
                {monthNames.map((name, i) => (
                  <option key={i} value={i + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                aria-label={bn ? "বছর" : "Year"}
                value={y}
                onChange={(e) => setView(toISO(new Date(Number(e.target.value), m - 1, 1)).slice(0, 7))}
                className="rounded-xl border border-line bg-white px-2.5 py-2 text-[15px] font-bold tabular-nums outline-none focus:border-blood"
              >
                {years.map((yr) => (
                  <option key={yr} value={yr}>
                    {num(yr, lang)}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => shift(1)}
              disabled={!canNext}
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-lg disabled:opacity-30"
              aria-label="next month"
            >
              ›
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[12px] font-semibold text-muted">
            {(bn ? WEEK_BN : WEEK_EN).map((w, i) => (
              <div key={w} className={`py-1 ${i === 5 ? "text-blood" : ""}`}>
                {w}
              </div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((iso, i) =>
              iso ? (
                <button
                  type="button"
                  key={iso}
                  disabled={!allowed(iso)}
                  onClick={() => pick(iso)}
                  className={`aspect-square rounded-xl text-[15px] font-semibold tabular-nums transition disabled:text-line ${
                    iso === value
                      ? "bg-blood text-white shadow-[0_4px_12px_-4px_rgba(193,18,31,0.7)]"
                      : iso === today
                        ? "border-2 border-blood/50 bg-white text-blood"
                        : "bg-white hover:bg-blood-soft"
                  }`}
                >
                  {num(Number(iso.slice(8)), lang)}
                </button>
              ) : (
                <span key={"e" + i} />
              ),
            )}
          </div>
          {quick.length > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {quick.map((q) => (
                <button type="button" key={q} onClick={() => pick(quickDates[q].iso)} className="chip">
                  {quickDates[q].label}
                </button>
              ))}
            </div>
          )}
        </div>
      </Sheet>
    </>
  );
}
