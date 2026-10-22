import React from "react";
import { PathRouteTabs } from "@/app/components/ui/PathRouteTabs";
import { EKUITAS_TABS } from "./tabs";

export default function EkuitasLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <PathRouteTabs accessibleLabel="Bagian Ekuitas" items={EKUITAS_TABS} />
      {children}
    </div>
  );
}
