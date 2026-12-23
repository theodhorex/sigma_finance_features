import { redirect } from "next/navigation";

// Review kini dilakukan di menu Jurnal Umum (filter "Perlu review"). Tautan lama diarahkan ke sana.
export default function ReviewLama() {
  redirect("/jurnal-umum?keputusan=REVIEW&bulan=semua");
}
