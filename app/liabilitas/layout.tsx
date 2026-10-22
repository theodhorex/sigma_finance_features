import React from "react";
import LiabilitasTabs from "./components/LiabilitasTabs";

export default function LiabilitasLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <LiabilitasTabs />
      {children}
    </div>
  );
}
