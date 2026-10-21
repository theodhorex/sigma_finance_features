"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavigationResponse } from "@/lib/types/dashboard";
import { Chevron } from "./icons";
import { buildSidebar, groupAktif, isAsetRouteActive, type AccordionKey } from "./sidebarModel";

export default function NavGroups({ groups }: { groups: NavigationResponse["groups"] }) {
  const pathname = usePathname();
  const activeKey = groupAktif(pathname, groups);

  // Menyimpan interaksi manual pengguna untuk tiap akordeon.
  const [userToggled, setUserToggled] = useState<{ [K in AccordionKey]?: boolean }>({});
  const [prevActiveKey, setPrevActiveKey] = useState<AccordionKey | null>(activeKey);

  // Bila berpindah ke rute di dalam akordeon baru, pastikan akordeon aktif tersebut terbuka.
  if (prevActiveKey !== activeKey) {
    setPrevActiveKey(activeKey);
    if (activeKey && userToggled[activeKey] === false) {
      setUserToggled((prev) => ({ ...prev, [activeKey]: undefined }));
    }
  }

  const sidebar = buildSidebar(groups);
  const posGroup = sidebar.groups.find((g) => g.id === "posisi-keuangan");
  if (!posGroup) return null;

  const toggleAccordion = (key: AccordionKey) => {
    const currentIsOpen = userToggled[key] ?? (activeKey === key);
    setUserToggled((prev) => ({ ...prev, [key]: !currentIsOpen }));
  };

  return (
    <div className="mt-4 pt-1">
      <p className="mb-1.5 px-4 text-xs font-semibold tracking-widest text-muted">
        {posGroup.title ?? "POSISI KEUANGAN"}
      </p>
      <div className="space-y-1">
        {/* Tautan tunggal Aset */}
        {posGroup.items?.map((item) => {
          const isActive = item.href === "/aset" ? isAsetRouteActive(pathname) : pathname === item.href;
          return (
            <div key={item.href}>
              <Link
                href={item.href}
                title={item.title ?? item.label}
                aria-current={isActive ? "page" : undefined}
                className={`flex w-full items-center justify-between rounded-[var(--radius-ctl)] px-4 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-pill text-pill-fg"
                    : "text-muted hover:bg-surface-2 hover:text-fg"
                }`}
              >
                <span>{item.label}</span>
              </Link>
            </div>
          );
        })}

        {/* Akordeon Liabilitas dan Ekuitas */}
        {posGroup.accordions?.map((acc) => {
          const isOpen = userToggled[acc.key] ?? (activeKey === acc.key);
          const panelId = `nav-acc-${acc.key}`;

          return (
            <div key={acc.key}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleAccordion(acc.key)}
                className="flex w-full items-center justify-between rounded-[var(--radius-ctl)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-surface-2"
              >
                <span>{acc.label}</span>
                <Chevron
                  className={`size-4 text-muted transition-transform duration-200 ${
                    isOpen ? "" : "-rotate-90"
                  }`}
                />
              </button>
              {isOpen && (
                <ul id={panelId} className="mt-1 mb-2 ml-5 border-l border-line pl-2 space-y-0.5">
                  {acc.items.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          title={item.title ?? item.label}
                          aria-current={isActive ? "page" : undefined}
                          className={`block truncate rounded-[var(--radius-ctl)] px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-surface-2 hover:text-fg ${
                            isActive ? "bg-surface-2 text-fg" : "text-muted"
                          }`}
                        >
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
