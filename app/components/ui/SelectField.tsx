// Komponen pemilih menu tarik-turun (select) terstandarisasi dengan label aksesibel.

import React from "react";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProperties extends React.SelectHTMLAttributes<HTMLSelectElement> {
  accessibleLabel: string;
  options: SelectOption[];
  emptyOptionLabel?: string;
  wrapperClassName?: string;
}

function ChevronDownIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="size-4"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M5.22 8.22a.75.75 0 011.06 0L10 11.94l3.72-3.72a.75.75 0 111.06 1.06l-4.25 4.25a.75.75 0 01-1.06 0L5.22 9.28a.75.75 0 010-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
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
      <select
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
      </select>
      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
        <ChevronDownIcon />
      </span>
    </div>
  );
}
