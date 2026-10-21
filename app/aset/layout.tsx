import React from "react";
import { PathRouteTabs } from "@/app/components/ui/PathRouteTabs";
import { ASET_TABS } from "./tabs";

export default function AsetLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <PathRouteTabs accessibleLabel="Bagian Aset" items={ASET_TABS} />
      {children}
    </div>
  );
}
