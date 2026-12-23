import type { ItemMenu } from "./MenuUtama";

export const MENU_UTAMA: ItemMenu[] = [
  { id: "beranda", label: "Laporan Keuangan", href: "/", ikon: "dashboard" },
  { id: "jurnal-umum", label: "Jurnal Umum", href: "/jurnal-umum", ikon: "dokumen" },
  { id: "menu-aset", label: "Aset", ikon: "aset", anak: [
    { id: "ringkasan-aset", label: "Ringkasan Aset", href: "/ringkasan/aset", ikon: "dashboard" },
    { id: "kas-bank", label: "Kas dan Bank", href: "/kas-bank", ikon: "bank" },
    { id: "piutang", label: "Piutang", href: "/piutang", ikon: "piutang" },
    { id: "persediaan", label: "Persediaan", href: "/persediaan", ikon: "dokumen" },
    { id: "proyek-pdp", label: "Proyek / PDP", href: "/piutang?tab=kertas", ikon: "laporan" },
    { id: "aset", label: "Daftar Aset", href: "/aset", ikon: "aset" },
  ] },
  { id: "menu-liabilitas", label: "Liabilitas", ikon: "hutang", anak: [
    { id: "ringkasan-liabilitas", label: "Ringkasan Liabilitas", href: "/ringkasan/liabilitas", ikon: "dashboard" },
    { id: "hutang", label: "Hutang", href: "/hutang", ikon: "hutang" },
    { id: "faktur", label: "Pajak (Faktur)", href: "/faktur", ikon: "faktur" },
  ] },
  { id: "menu-ekuitas", label: "Ekuitas", ikon: "laporan", anak: [
    { id: "ringkasan-ekuitas", label: "Ringkasan Ekuitas", href: "/ringkasan/ekuitas", ikon: "dashboard" },
    { id: "ekuitas", label: "Perubahan Ekuitas", href: "/ekuitas", ikon: "laporan" },
  ] },
  { id: "arsip", label: "Arsip Laporan", href: "/arsip", ikon: "arsip" },
  { id: "pengaturan", label: "Pengaturan", href: "/pengaturan", ikon: "pengaturan" },
];

