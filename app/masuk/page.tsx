import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { penggunaSaatIni } from "@/lib/auth";
import FormMasuk from "@/components/FormMasuk";

export const dynamic = "force-dynamic";

export default async function HalamanMasuk() {
  if (await penggunaSaatIni()) redirect("/");
  const pertama = (await prisma.pengguna.count()) === 0;
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-4 text-ink">
      <div className="w-full max-w-sm rounded-card bg-surface p-6 shadow-card">
        <h1 className="text-xl font-bold">{pertama ? "Buat admin pertama" : "Masuk"}</h1>
        <p className="mb-4 mt-1 text-sm text-ink-soft">
          {pertama ? "Belum ada pengguna. Akun ini mengatur perusahaan dan menambah pengguna lain. Simpan kata sandinya: tidak ada pemulihan lewat email." : "Sistem pembukuan"}
        </p>
        <FormMasuk pertama={pertama} />
      </div>
    </main>
  );
}
