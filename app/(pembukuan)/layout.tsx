import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { penggunaSaatIni } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AkunSaya from "@/components/AkunSaya";
import MenuUtama from "@/components/ui/MenuUtama";
import MenuPengaturan from "@/components/ui/MenuPengaturan";
import Merek from "@/components/ui/Merek";
import { MENU_UTAMA } from "@/components/ui/menu-utama";

export default async function LayoutPembukuan({ children }: { children: ReactNode }) {
  const akun = await penggunaSaatIni();
  if (!akun) redirect("/masuk");
  const perluReview = await prisma.transaksi.count({
    where: { keputusan: "REVIEW", arah: { in: ["MASUK", "KELUAR"] } },
  });

  return (
    <>
      <a href="#isi-pembukuan" className="no-print sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-brand">Lewati ke isi halaman</a>
      <header className="no-print relative z-20 border-b border-line bg-surface lg:sticky lg:top-0">
        <div className="mx-auto grid max-w-screen-2xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 sm:px-6 lg:px-8 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:gap-x-5">
          <div className="min-w-0 py-2.5"><Merek /></div>
          <div className="col-start-2 row-start-1 justify-self-end xl:col-start-3">
            <AkunSaya akun={{ username: akun.username, nama: akun.nama, peran: akun.peran }} />
          </div>
          <Suspense fallback={null}>
            <MenuUtama item={MENU_UTAMA} label="Menu utama" jumlahPerluReview={perluReview} />
            <MenuPengaturan admin={akun.peran === "ADMIN"} />
          </Suspense>
        </div>
      </header>
      <main id="isi-pembukuan" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-screen-2xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">{children}</main>
    </>
  );
}
