import { Suspense } from "react";
import LiabilitasPageContent from "./components/LiabilitasPageContent";

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function LiabilitasSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Memuat data liabilitas">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-[116px]" />
        ))}
      </div>
      <div className="skeleton h-[112px]" />
      <div className="skeleton h-[460px]" />
    </div>
  );
}

export default function LiabilitasPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<LiabilitasSkeleton />}>
      <LiabilitasPageContent searchParams={searchParams} basePath="/liabilitas" />
    </Suspense>
  );
}
