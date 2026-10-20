import { Suspense } from "react";
import UploadWizard from "../components/UploadWizard";
import UploadHistory from "../components/UploadHistory";

export default function Page() {
  return (
    <div className="space-y-6">
      <UploadWizard />
      <Suspense fallback={<div className="skeleton h-64" role="status" aria-label="Memuat riwayat upload" />}>
        <UploadHistory />
      </Suspense>
    </div>
  );
}
