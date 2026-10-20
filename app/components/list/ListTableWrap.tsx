import React from "react";
import ListEmptyState, { type ListEmptyStateProps } from "./ListEmptyState";

export interface ListTableWrapProps {
  children: React.ReactNode;
  ariaLabel: string;
  isEmpty?: boolean;
  emptyState?: React.ReactNode;
  emptyProps?: ListEmptyStateProps;
}

export default function ListTableWrap({
  children,
  ariaLabel,
  isEmpty = false,
  emptyState,
  emptyProps,
}: ListTableWrapProps) {
  if (isEmpty) {
    return emptyState ?? <ListEmptyState {...emptyProps} />;
  }

  return (
    <div
      className="table-wrap table-wrap-y rounded-b-[var(--radius-card)]"
      tabIndex={0}
      role="region"
      aria-label={ariaLabel}
    >
      <table className="tbl tbl-fit">
        {children}
      </table>
    </div>
  );
}
