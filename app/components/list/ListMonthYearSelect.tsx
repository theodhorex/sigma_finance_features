import { MONTH_NAMES } from "@/lib/format";
import { Select } from "@/app/components/ui/Select";

const DEFAULT_YEARS = Array.from({ length: 6 }, (_, i) => 2026 - i);

export interface ListMonthYearSelectProps {
  month: number;
  year: number;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  years?: number[];
  monthId?: string;
  yearId?: string;
}

export default function ListMonthYearSelect({
  month,
  year,
  onMonthChange,
  onYearChange,
  years = DEFAULT_YEARS,
  monthId = "filter-bulan",
  yearId = "filter-tahun",
}: ListMonthYearSelectProps) {
  return (
    <>
      <div className="relative min-w-[130px]">
        <label htmlFor={monthId} className="sr-only">
          Pilih Bulan
        </label>
        <Select
          id={monthId}
          value={month}
          onChange={(e) => onMonthChange(Number(e.target.value))}
          className="field appearance-none cursor-pointer pr-8 text-xs font-medium"
        >
          {MONTH_NAMES.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </Select>
      </div>

      <div className="relative min-w-[100px]">
        <label htmlFor={yearId} className="sr-only">
          Pilih Tahun
        </label>
        <Select
          id={yearId}
          value={year}
          onChange={(e) => onYearChange(Number(e.target.value))}
          className="field appearance-none cursor-pointer pr-8 text-xs font-medium"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
      </div>
    </>
  );
}
