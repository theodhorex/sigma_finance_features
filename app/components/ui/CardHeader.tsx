// Komponen kepala kartu terstandarisasi dengan penataan judul, deskripsi pembantu, dan slot aksi.
import React from "react";

export interface CardHeaderProperties {
  title: string;
  subtitle?: string;
  titleIdentifier?: string;
  level?: 2 | 3 | 4;
  action?: React.ReactNode;
  className?: string;
}

export function CardHeader({
  title,
  subtitle,
  titleIdentifier,
  level = 2,
  action,
  className,
}: CardHeaderProperties) {
  const HeadingTag = `h${level}` as "h2" | "h3" | "h4";
  const combinedClassName = ["card-head", className].filter(Boolean).join(" ");

  return (
    <div className={combinedClassName}>
      <div>
        <HeadingTag id={titleIdentifier} className="card-title">
          {title}
        </HeadingTag>
        {subtitle && <p className="card-sub">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}
