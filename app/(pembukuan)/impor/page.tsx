import { redirect } from "next/navigation";

// Impor Data kini sub-menu Pengaturan. Tautan lama diarahkan ke sana.
export default function ImporLama() {
  redirect("/pengaturan?bagian=impor");
}
