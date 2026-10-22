import { Select } from "@/app/components/ui/Select";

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
      <Select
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
      </Select>
    </div>
  );
}
