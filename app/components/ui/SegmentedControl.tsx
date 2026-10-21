// Komponen kontrol segmen dan tab berbasis kotak bersudut dengan atribut status aksesibel.

"use client";

import React from "react";

export interface SegmentedControlItem<T extends string> {
  value: T;
  label: string;
  countBadge?: number;
}

export interface SegmentedControlProperties<T extends string> {
  accessibleLabel: string;
  items: SegmentedControlItem<T>[];
  selectedItem: T;
  onSelectionChange: (selected: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string>({
  accessibleLabel,
  items,
  selectedItem,
  onSelectionChange,
  className = "",
}: SegmentedControlProperties<T>) {
  return (
    <div role="group" aria-label={accessibleLabel} className={`seg ${className}`}>
      {items.map((item) => {
        const isSelected = item.value === selectedItem;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelectionChange(item.value)}
            className="seg-item inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium"
          >
            <span>{item.label}</span>
            {item.countBadge !== undefined ? (
              <span
                className={`badge px-1.5 py-0.5 text-xs ${
                  isSelected ? "bg-surface-2 text-fg font-semibold" : "bg-surface text-muted"
                }`}
              >
                {item.countBadge.toLocaleString("id-ID")}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
