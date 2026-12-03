import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function monthStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function CalendarPicker({
  value,
  markedDates = [],
  onSelect,
  locale,
}: {
  /** ISO-like date or datetime-local value. Only the date part is used. */
  value: string;
  markedDates?: string[];
  onSelect: (date: string) => void;
  locale: string;
}) {
  const selected = value.slice(0, 10);
  const [month, setMonth] = useState(() => {
    const parsed = selected ? new Date(`${selected}T12:00:00`) : new Date();
    return monthStart(parsed);
  });

  useEffect(() => {
    if (!selected) return;
    const parsed = new Date(`${selected}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) return;
    setMonth((current) =>
      current.getFullYear() === parsed.getFullYear() && current.getMonth() === parsed.getMonth()
        ? current
        : monthStart(parsed),
    );
  }, [selected]);

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const first = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7; // Monday-first
  const today = dateKey(new Date());
  const marks = new Set(markedDates);
  const weekdayNames = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(2024, 0, 1 + index); // Monday, 1 Jan 2024
    return date.toLocaleDateString(locale, { weekday: "short" });
  });

  return (
    <div className="calendar-picker">
      <div className="calendar-picker-head">
        <button
          type="button"
          className="calendar-nav"
          onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}
          aria-label="Previous month"
        >
          <ChevronLeft size={12} />
        </button>
        <strong>{month.toLocaleDateString(locale, { month: "long", year: "numeric" })}</strong>
        <button
          type="button"
          className="calendar-nav"
          onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}
          aria-label="Next month"
        >
          <ChevronRight size={12} />
        </button>
      </div>
      <div className="calendar-weekdays">
        {weekdayNames.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className="calendar-grid">
        {Array.from({ length: offset }, (_, index) => (
          <span key={`empty-${index}`} className="calendar-empty" />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1;
          const key = dateKey(new Date(year, monthIndex, day));
          return (
            <button
              type="button"
              key={key}
              className={[
                "calendar-day",
                key === selected ? "is-selected" : "",
                key === today ? "is-today" : "",
                marks.has(key) ? "has-mark" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => onSelect(key)}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
