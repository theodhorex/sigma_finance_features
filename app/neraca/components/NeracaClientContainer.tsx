"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { KategoriItem, NeracaPilarResult, PilarParam } from "@/lib/types/neraca";
import { getPilarTheme } from "../lib/format";
import NeracaSummaryCards from "./NeracaSummaryCards";
import NeracaFilterBar from "./NeracaFilterBar";
import NeracaCategoryTable from "./NeracaCategoryTable";
import CategoryFormModal from "./CategoryFormModal";
import ToggleStatusConfirmDialog from "./ToggleStatusConfirmDialog";
import { CheckCircleIcon, XCloseIcon } from "./NeracaIcons";

interface NeracaClientContainerProps {
  initialData: NeracaPilarResult;
  pilar: PilarParam;
  month: number;
  year: number;
  initialShowInactive: boolean;
  basePath?: string;
}

export default function NeracaClientContainer({
  initialData,
  pilar,
  month,
  year,
  initialShowInactive,
  basePath,
}: NeracaClientContainerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const theme = useMemo(() => getPilarTheme(pilar), [pilar]);
  const currentBasePath = basePath ?? `/neraca/${pilar}`;

  const [showInactive, setShowInactive] = useState(initialShowInactive);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modal Tambah / Ubah
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [categoryToEdit, setCategoryToEdit] = useState<KategoriItem | null>(null);

  // Dialog Konfirmasi Toggle Status
  const [isToggleDialogOpen, setIsToggleDialogOpen] = useState(false);
  const [categoryToToggle, setCategoryToToggle] = useState<KategoriItem | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 4000);
  };

  const handleMonthChange = (newMonth: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("month", String(newMonth));
    params.set("year", String(year));
    router.push(`${currentBasePath}?${params.toString()}`, { scroll: false });
  };

  const handleYearChange = (newYear: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("month", String(month));
    params.set("year", String(newYear));
    router.push(`${currentBasePath}?${params.toString()}`, { scroll: false });
  };

  const handleToggleInactive = (val: boolean) => {
    setShowInactive(val);
    const params = new URLSearchParams(searchParams.toString());
    if (val) {
      params.set("includeInactive", "true");
    } else {
      params.delete("includeInactive");
    }
    router.replace(`${currentBasePath}?${params.toString()}`, { scroll: false });
  };

  const allItems = initialData.items;
  const activeItems = useMemo(() => allItems.filter((i) => i.isActive), [allItems]);
  const inactiveItems = useMemo(() => allItems.filter((i) => !i.isActive), [allItems]);

  // Total pilar dari backend atau kalkulasi aktif
  const totalPilar = useMemo(() => {
    return activeItems.reduce((sum, item) => sum + item.saldo, 0);
  }, [activeItems]);

  const displayedItems = useMemo(() => {
    return showInactive ? allItems : activeItems;
  }, [showInactive, allItems, activeItems]);

  return (
    <div className="space-y-6">
      {/* Toast Notifikasi Sukses */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-xl bg-ok/15 border border-ok/30 text-ok text-xs flex items-center justify-between animate-in fade-in duration-200"
        >
          <div className="flex items-center gap-2">
            <CheckCircleIcon className="size-4 shrink-0" />
            <span className="font-medium">{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-muted hover:text-fg p-0.5"
            aria-label="Tutup notifikasi"
          >
            <XCloseIcon className="size-3.5" />
          </button>
        </div>
      )}

      {/* 3 Kartu Ringkasan (Total Pilar, Kategori Aktif, Kategori Nonaktif) */}
      <NeracaSummaryCards
        total={totalPilar}
        activeCount={activeItems.length}
        inactiveCount={inactiveItems.length}
        theme={theme}
      />

      {/* Filter Bar (Periode Month/Year, Toggle Nonaktif, Tombol Tambah) */}
      <NeracaFilterBar
        month={month}
        year={year}
        showInactive={showInactive}
        onMonthChange={handleMonthChange}
        onYearChange={handleYearChange}
        onToggleInactive={handleToggleInactive}
        onAddClick={() => {
          setCategoryToEdit(null);
          setIsFormModalOpen(true);
        }}
        theme={theme}
      />

      {/* Tabel Kategori Tujuan */}
      <NeracaCategoryTable
        items={displayedItems}
        pilar={pilar}
        theme={theme}
        periodLabel={initialData.period.label}
        onEdit={(item) => {
          setCategoryToEdit(item);
          setIsFormModalOpen(true);
        }}
        onToggleStatus={(item) => {
          setCategoryToToggle(item);
          setIsToggleDialogOpen(true);
        }}
      />

      {/* Modal Tambah / Ubah Kategori */}
      <CategoryFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setCategoryToEdit(null);
        }}
        pilar={pilar}
        theme={theme}
        categoryToEdit={categoryToEdit}
        onSuccess={() => {
          showToast(
            categoryToEdit
              ? `Kategori "${categoryToEdit.nama}" berhasil diperbarui.`
              : "Kategori tujuan baru berhasil ditambahkan."
          );
          router.refresh();
        }}
      />

      {/* Dialog Konfirmasi Toggle Status */}
      <ToggleStatusConfirmDialog
        isOpen={isToggleDialogOpen}
        category={categoryToToggle}
        onClose={() => {
          setIsToggleDialogOpen(false);
          setCategoryToToggle(null);
        }}
        onSuccess={() => {
          if (categoryToToggle) {
            showToast(
              categoryToToggle.isActive
                ? `Kategori "${categoryToToggle.nama}" berhasil dinonaktifkan.`
                : `Kategori "${categoryToToggle.nama}" berhasil diaktifkan kembali.`
            );
          }
          router.refresh();
        }}
      />
    </div>
  );
}
