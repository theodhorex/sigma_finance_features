import { ChevronDownIcon } from "./icons";

export interface ListFilterSelectProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  activeClass?: string;
  minWidth?: string;
}

export default function ListFilterSelect({
  id,
  label,
  value,
  onChange,
  options,
  placeholder = "Semua",
  activeClass = "border-ok text-ok font-semibold",
  minWidth = "min-w-[150px]",
}: ListFilterSelectProps) {
  return (
    <div className={`relative ${minWidth}`}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`field appearance-none cursor-pointer pr-8 text-xs ${value ? activeClass : ""}`}
      >
        <option value="">{placeholder}</option>
        {options.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
        <ChevronDownIcon />
      </span>
    </div>
  );
}
