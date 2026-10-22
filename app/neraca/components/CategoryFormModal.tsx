"use client";

import { useEffect, useRef, useState } from "react";
import type { PosisiMutasi } from "@prisma/client";
import type { KategoriItem, PilarParam } from "@/lib/types/neraca";
import { validateCategoryForm } from "../lib/validation";
import type { PilarTheme } from "../lib/format";
import { AlertCircleIcon, SpinnerIcon, XCloseIcon } from "./NeracaIcons";
import { Select } from "@/app/components/ui/Select";

interface CategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  pilar: PilarParam;
  theme: PilarTheme;
  categoryToEdit?: KategoriItem | null;
  onSuccess: () => void;
}

function CategoryFormModalContent({
  onClose,
  pilar,
  theme,
  categoryToEdit,
  onSuccess,
}: Omit<CategoryFormModalProps, "isOpen">) {
  const isEditing = Boolean(categoryToEdit);
  const [nama, setNama] = useState(categoryToEdit?.nama ?? "");
  const [saldoNormal, setSaldoNormal] = useState<PosisiMutasi>(
    categoryToEdit?.saldoNormal ?? (pilar === "aset" ? "DEBIT" : "KREDIT")
  );
  const [urutan, setUrutan] = useState(String(categoryToEdit?.urutan ?? 10));
  const [fieldErrors, setFieldErrors] = useState<{ nama?: string; saldoNormal?: string; urutan?: string }>({});
  const [serverError, setServerError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousActiveElement.current = document.activeElement as HTMLElement | null;

    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
      if (previousActiveElement.current) {
        previousActiveElement.current.focus();
      }
    };
  }, [isSubmitting, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");

    const validation = validateCategoryForm({
      nama,
      saldoNormal: isEditing ? undefined : saldoNormal,
      urutan,
    });

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      if (isEditing && categoryToEdit) {
        const res = await fetch(`/api/neraca/kategori/${categoryToEdit.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama: validation.data!.nama,
            urutan: validation.data!.urutan,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          setServerError(errData.error || `Gagal memperbarui kategori (${res.status})`);
          return;
        }
      } else {
        const res = await fetch("/api/neraca/kategori", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama: validation.data!.nama,
            kategoriNeraca: theme.pilarEnum,
            saldoNormal: validation.data!.saldoNormal ?? (pilar === "aset" ? "DEBIT" : "KREDIT"),
            urutan: validation.data!.urutan ?? 10,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          setServerError(errData.error || `Gagal menambahkan kategori (${res.status})`);
          return;
        }
      }

      onSuccess();
      onClose();
    } catch {
      setServerError("Terjadi kesalahan jaringan. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-kategori-title"
        className="card w-full max-w-md shadow-2xl p-6 bg-surface border border-line"
      >
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <h2 id="modal-kategori-title" className="text-base font-semibold text-fg">
            {isEditing ? `Ubah Kategori Tujuan — ${theme.label}` : `Tambah Kategori Tujuan — ${theme.label}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-muted hover:text-fg p-1 rounded-md transition-colors"
            aria-label="Tutup modal"
          >
            <XCloseIcon className="size-4" />
          </button>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-lg bg-bad/15 border border-bad/30 text-bad text-xs flex items-start gap-2"
          >
            <AlertCircleIcon className="size-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Peringatan</p>
              <p className="mt-0.5">{serverError}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="kategori-nama" className="block text-xs font-medium text-fg mb-1.5">
              Nama Kategori Tujuan <span className="text-bad">*</span>
            </label>
            <input
              id="kategori-nama"
              ref={nameInputRef}
              type="text"
              value={nama}
              onChange={(e) => {
                setNama(e.target.value);
                if (fieldErrors.nama) setFieldErrors((prev) => ({ ...prev, nama: undefined }));
              }}
              placeholder={
                pilar === "aset"
                  ? 'Contoh: "Kas Operasional", "Piutang Usaha"'
                  : pilar === "liabilitas"
                  ? 'Contoh: "Hutang Usaha", "Pinjaman Bank"'
                  : 'Contoh: "Modal Disetor", "Prive Pemilik"'
              }
              className={`field w-full text-xs ${fieldErrors.nama ? "border-bad focus:border-bad" : ""}`}
              disabled={isSubmitting}
            />
            {fieldErrors.nama && (
              <p className="text-[11px] text-bad mt-1">{fieldErrors.nama}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="kategori-saldo-normal" className="block text-xs font-medium text-fg mb-1.5">
                Saldo Normal
              </label>
              <Select
                id="kategori-saldo-normal"
                value={saldoNormal}
                onChange={(e) => setSaldoNormal(e.target.value as PosisiMutasi)}
                className="field w-full text-xs"
                disabled={isSubmitting || isEditing}
              >
                <option value="DEBIT">DEBIT (Normal Aset)</option>
                <option value="KREDIT">KREDIT (Normal Liabilitas/Ekuitas)</option>
              </Select>
              {isEditing && (
                <p className="text-[10px] text-muted mt-1">Saldo normal terkunci setelah dibuat.</p>
              )}
            </div>

            <div>
              <label htmlFor="kategori-urutan" className="block text-xs font-medium text-fg mb-1.5">
                Urutan Tampil
              </label>
              <input
                id="kategori-urutan"
                type="number"
                min={0}
                value={urutan}
                onChange={(e) => {
                  setUrutan(e.target.value);
                  if (fieldErrors.urutan) setFieldErrors((prev) => ({ ...prev, urutan: undefined }));
                }}
                className={`field w-full text-xs ${fieldErrors.urutan ? "border-bad focus:border-bad" : ""}`}
                disabled={isSubmitting}
              />
              {fieldErrors.urutan && (
                <p className="text-[11px] text-bad mt-1">{fieldErrors.urutan}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="btn btn-ghost text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn bg-btn hover:bg-btn/90 text-white text-xs font-semibold"
            >
              {isSubmitting ? (
                <>
                  <SpinnerIcon className="size-3.5" />
                  <span>{isEditing ? "Menyimpan..." : "Menambahkan..."}</span>
                </>
              ) : (
                <span>{isEditing ? "Simpan Perubahan" : "Tambah Kategori"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CategoryFormModal({
  isOpen,
  onClose,
  pilar,
  theme,
  categoryToEdit,
  onSuccess,
}: CategoryFormModalProps) {
  if (!isOpen) return null;

  return (
    <CategoryFormModalContent
      key={categoryToEdit ? categoryToEdit.id : "new"}
      onClose={onClose}
      pilar={pilar}
      theme={theme}
      categoryToEdit={categoryToEdit}
      onSuccess={onSuccess}
    />
  );
}
