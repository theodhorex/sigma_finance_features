// Nilai ketetapan ditampilkan dengan nama yang mudah dibaca, di menu tempat nilai itu dipakai.
import { prisma } from "@/lib/prisma";
import TabelPengaturan from "@/components/TabelPengaturan";

export default async function TabelKetentuan({ daftar }: { daftar: { kunci: string; nama: string; keterangan: string }[] }) {
  const ada = await prisma.ketetapan.findMany({ where: { kunci: { in: daftar.map((d) => d.kunci) } } });
  return (
    <TabelPengaturan tabel="ketetapan" kunciId="kunci" namaBaris="ketentuan" bolehTambah={false} bolehHapus={false}
      kolom={[
        { kunci: "nama", label: "Ketentuan", tipe: "teks", tetap: true, lebar: "260px" },
        { kunci: "nilai", label: "Nilai", tipe: "teks", lebar: "180px" },
        { kunci: "keterangan", label: "Keterangan", tipe: "panjang" },
      ]}
      baris={daftar.map((d) => { const x = ada.find((a) => a.kunci === d.kunci); return { kunci: d.kunci, nama: d.nama, nilai: x?.nilai ?? "", keterangan: x?.keterangan ?? d.keterangan }; })} />
  );
}
