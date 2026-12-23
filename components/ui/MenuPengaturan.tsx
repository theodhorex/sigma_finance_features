"use client";

import { usePathname } from "next/navigation";
import MenuUtama, { type ItemMenu } from "@/components/ui/MenuUtama";
import { BAGIAN } from "@/lib/menu-pengaturan";

function buatMenu(admin: boolean): ItemMenu[] {
  const grup = new Map<string, ItemMenu>();
  for (const bagian of BAGIAN) {
    if (bagian.induk || (!admin && bagian.admin)) continue;
    const anak = { id: bagian.id, label: bagian.label, ikon: bagian.ikon, href: `/pengaturan?bagian=${bagian.id}` };
    const menu = grup.get(bagian.grup);
    if (menu) menu.anak?.push(anak);
    else grup.set(bagian.grup, { id: bagian.grup, label: bagian.grup, ikon: bagian.ikon, anak: [anak] });
  }
  return Array.from(grup.values());
}

const MENU_ADMIN = buatMenu(true);
const MENU_PENCATAT = buatMenu(false);

export default function MenuPengaturan({ admin }: { admin: boolean }) {
  if (usePathname() !== "/pengaturan") return null;
  return <MenuUtama item={admin ? MENU_ADMIN : MENU_PENCATAT} label="Menu pengaturan" sekunder />;
}
