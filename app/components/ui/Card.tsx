// Komponen kontainer kartu permukaan dengan varian gaya tema dan radius sudut standar.
import React from "react";

export interface CardProperties extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "subtle" | "interactive";
  children?: React.ReactNode;
}

const variantStyles: Record<NonNullable<CardProperties["variant"]>, string> = {
  default: "card",
  subtle: "card bg-surface-2 border-line shadow-none",
  interactive: "card transition-colors hover:border-muted/40",
};

export function Card({
  variant = "default",
  className,
  children,
  ...rest
}: CardProperties) {
  const combinedClassName = [variantStyles[variant], className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={combinedClassName} {...rest}>
      {children}
    </div>
  );
}
