import { redirect } from "next/navigation";

// Laporan tahunan kini ada di Laporan Keuangan (pilihan "Tahunan").
export default function TahunanLama() {
  redirect("/?mode=tahun");
}
