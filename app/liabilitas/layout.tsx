import React, { Suspense } from "react";
import LiabilitasTabs from "./components/LiabilitasTabs";
import LiabilitasTabsBar from "./components/LiabilitasTabsBar";

export default function LiabilitasLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<LiabilitasTabs />}>
        <LiabilitasTabsBar />
      </Suspense>
      {children}
    </div>
  );
}
