// Komponen pemilih menu tarik-turun (select) terstandarisasi dengan label aksesibel.

import React from "react";
import { Select } from "./Select";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProperties extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "value" | "defaultValue" | "multiple" | "size"> {
  value?: string | number;
  defaultValue?: string | number;
  accessibleLabel: string;
  options: SelectOption[];
  emptyOptionLabel?: string;
  wrapperClassName?: string;
}

export function SelectField({
  id,
  accessibleLabel,
  options,
  emptyOptionLabel,
  wrapperClassName = "",
  className = "",
  disabled,
  ...selectProps
}: SelectFieldProperties) {
  const selectId = id ?? (selectProps.name ? `select-${selectProps.name}` : undefined);

  return (
    <div className={`relative ${wrapperClassName}`}>
      {selectId ? (
        <label htmlFor={selectId} className="sr-only">
          {accessibleLabel}
        </label>
      ) : (
        <span className="sr-only">{accessibleLabel}</span>
      )}
      <Select
        id={selectId}
        aria-label={accessibleLabel}
        disabled={disabled}
        className={`field appearance-none cursor-pointer pr-8 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
        {...selectProps}
      >
        {emptyOptionLabel !== undefined ? (
          <option value="">{emptyOptionLabel}</option>
        ) : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
