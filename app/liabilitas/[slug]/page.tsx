import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getLiabilitasCategoryBySlug } from "@/lib/server/liabilitas-slug";
import LiabilitasPageContent from "../components/LiabilitasPageContent";

export const instant = false;

type Params = Promise<{ slug: string }>;
type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function LiabilitasSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Memuat data liabilitas kategori">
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

export default async function LiabilitasSlugPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SP;
}) {
  const { slug } = await params;
  await connection(); // lookup kategori memakai DB: jangan ikut di-prerender
  const categoryName = await getLiabilitasCategoryBySlug(slug);

  if (!categoryName) {
    notFound();
  }

  return (
    <Suspense fallback={<LiabilitasSkeleton />}>
      <LiabilitasPageContent
        searchParams={searchParams}
        basePath={`/liabilitas/${slug}`}
        lockedKategori={categoryName}
      />
    </Suspense>
  );
}
