"use client";

import { useState, useMemo } from "react";
import type { KategoriTujuanRingkas, LogikaRule, PilarNeraca, RuleDetail, RuleDetailRingkas, TipeUploadRule } from "@/lib/types/rules";
import { Plus, Pencil, CloseIcon, Spinner } from "./RuleIcons";
import { Select } from "@/app/components/ui/Select";

interface RuleFormProps {
  kategoriList: KategoriTujuanRingkas[];
  editingRule: RuleDetailRingkas | null;
  isOpen: boolean;
  onToggleOpen: () => void;
  onCancelEdit: () => void;
  onSuccess: (savedRule: RuleDetail, isEdit: boolean) => void;
}

const TIPE_OPTIONS: { value: TipeUploadRule; label: string }[] = [
  { value: "PENGELUARAN", label: "Pengeluaran" },
  { value: "PEMASUKAN", label: "Pemasukan" },
  { value: "ASET", label: "Aset" },
  { value: "LIABILITAS", label: "Liabilitas" },
];

const PILAR_OPTIONS: { value: PilarNeraca; label: string }[] = [
  { value: "ASET", label: "Aset" },
  { value: "LIABILITAS", label: "Liabilitas" },
  { value: "EKUITAS", label: "Ekuitas" },
];

const LOGIKA_OPTIONS: { value: LogikaRule; label: string }[] = [
  { value: "TIDAK_BERPENGARUH", label: "Tidak berpengaruh ke akun lain (1 sisi)" },
  { value: "MENAMBAH_KATEGORI_LAIN", label: "Menambah akun lain (+) (2 sisi)" },
  { value: "MENGURANGI_KATEGORI_LAIN", label: "Mengurangi akun lain (-) (2 sisi)" },
];

export default function RuleForm({
  kategoriList,
  editingRule,
  isOpen,
  onToggleOpen,
  onCancelEdit,
  onSuccess,
}: RuleFormProps) {
  const [keyword, setKeyword] = useState(() => editingRule?.keyword ?? "");
  const [type, setType] = useState<TipeUploadRule>(() => editingRule?.type ?? "PENGELUARAN");
  const [pilarUtama, setPilarUtama] = useState<PilarNeraca>(
    () => editingRule?.kategoriTujuan.kategoriNeraca ?? "ASET",
  );
  const [rawKategoriTujuanId, setRawKategoriTujuanId] = useState(
    () => editingRule?.kategoriTujuanId ?? "",
  );
  const [targetValue, setTargetValue] = useState(() => editingRule?.targetValue ?? "");
  const [logika, setLogika] = useState<LogikaRule>(
    () => editingRule?.logikaPerhitungan ?? "TIDAK_BERPENGARUH",
  );
  const [pilarTerdampak, setPilarTerdampak] = useState<PilarNeraca>(
    () => editingRule?.kategoriTujuanTerdampak?.kategoriNeraca ?? "LIABILITAS",
  );
  const [rawKategoriTerdampakId, setRawKategoriTerdampakId] = useState(
    () => editingRule?.kategoriTujuanTerdampakId ?? "",
  );
  const [priority, setPriority] = useState(() => String(editingRule?.priority ?? "0"));

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Filter selectable options
  const selectableUtama = useMemo(() => {
    return kategoriList.filter((k) => k.kategoriNeraca === pilarUtama);
  }, [kategoriList, pilarUtama]);

  const kategoriTujuanId = useMemo(() => {
    if (selectableUtama.some((k) => k.id === rawKategoriTujuanId)) {
      return rawKategoriTujuanId;
    }
    return selectableUtama[0]?.id ?? "";
  }, [selectableUtama, rawKategoriTujuanId]);

  const selectableTerdampak = useMemo(() => {
    return kategoriList.filter(
      (k) => k.kategoriNeraca === pilarTerdampak && k.id !== kategoriTujuanId,
    );
  }, [kategoriList, pilarTerdampak, kategoriTujuanId]);

  const kategoriTerdampakId = useMemo(() => {
    if (logika === "TIDAK_BERPENGARUH") return "";
    if (selectableTerdampak.some((k) => k.id === rawKategoriTerdampakId)) {
      return rawKategoriTerdampakId;
    }
    return selectableTerdampak[0]?.id ?? "";
  }, [logika, selectableTerdampak, rawKategoriTerdampakId]);

  const placeholderTargetValue = useMemo(() => {
    if (logika !== "TIDAK_BERPENGARUH" && kategoriTerdampakId) {
      const k = kategoriList.find((item) => item.id === kategoriTerdampakId);
      return k ? `Otomatis: ${k.nama}` : "";
    }
    const k = kategoriList.find((item) => item.id === kategoriTujuanId);
    return k ? `Otomatis: ${k.nama}` : "";
  }, [logika, kategoriTujuanId, kategoriTerdampakId, kategoriList]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!keyword.trim()) {
      setErrorMsg("Kata kunci wajib diisi.");
      return;
    }

    if (!kategoriTujuanId) {
      setErrorMsg("Kategori Tujuan Utama wajib dipilih.");
      return;
    }

    if (logika !== "TIDAK_BERPENGARUH" && !kategoriTerdampakId) {
      setErrorMsg("Kategori Tujuan Terdampak wajib dipilih jika memakai jurnal 2-sisi.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        keyword: keyword.trim(),
        type,
        targetValue: targetValue.trim(),
        kategoriTujuanId,
        logikaPerhitungan: logika,
        kategoriTujuanTerdampakId: logika !== "TIDAK_BERPENGARUH" ? kategoriTerdampakId : null,
        priority: Number.parseInt(priority, 10) || 0,
      };

      const url = editingRule
        ? `/api/rules-kategori?id=${encodeURIComponent(editingRule.id)}`
        : "/api/rules-kategori";

      const res = await fetch(url, {
        method: editingRule ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingRule ? { ...payload, id: editingRule.id } : payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menyimpan aturan kategorisasi.");
        return;
      }

      const msg = editingRule
        ? "Aturan kategorisasi berhasil diperbarui."
        : "Aturan kategorisasi baru berhasil ditambahkan.";
      setSuccessMsg(msg);

      if (!editingRule) {
        setKeyword("");
        setTargetValue("");
        setPriority("0");
      }

      onSuccess(data, !!editingRule);
    } catch {
      setErrorMsg("Terjadi gangguan koneksi jaringan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <div className="card-head">
        <div className="flex items-center gap-2">
          {editingRule ? (
            <Pencil className="size-4 text-warn" />
          ) : (
            <Plus className="size-4 text-info" />
          )}
          <h2 className="card-title text-sm">
            {editingRule ? "Ubah Aturan Kategorisasi" : "Tambah Aturan Baru"}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {editingRule && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="btn btn-ghost py-1 px-2.5 min-h-0 text-xs"
            >
              <CloseIcon className="size-3.5" /> Batal Ubah
            </button>
          )}
          <button
            type="button"
            onClick={onToggleOpen}
            aria-expanded={isOpen}
            aria-controls="rule-form-body"
            className="btn btn-ghost py-1 px-2.5 min-h-0 text-xs"
          >
            {isOpen ? "Tutup" : "Buka"}
          </button>
        </div>
      </div>

      {isOpen && (
        <form id="rule-form-body" onSubmit={handleSubmit} className="card-body space-y-4">
        {/* 1. Keyword */}
        <div>
          <label htmlFor="rule-keyword" className="block text-xs font-medium text-fg mb-1">
            1) Kata Kunci Pada Deskripsi / Transaksi <span className="text-bad">*</span>
          </label>
          <input
            id="rule-keyword"
            type="text"
            required
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder='cth: "Pinjaman BCA", "Shopee", "Beli Mesin"'
            className="field"
          />
        </div>

        {/* 2. Tipe Upload */}
        <div>
          <span className="block text-xs font-medium text-fg mb-1.5">2) Tipe Unggah Transaksi</span>
          <div className="grid grid-cols-2 gap-1.5">
            {TIPE_OPTIONS.map((opt) => {
              const active = type === opt.value;
              return (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => setType(opt.value)}
                  className={`btn py-1.5 px-2 text-xs font-medium min-h-0 ${
                    active ? "btn-primary ring-1 ring-focus" : "btn-ghost"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3 & 4. Pilar & Kategori Utama */}
        <div className="p-3 rounded-[var(--radius-ctl)] border border-line bg-surface-2/40 space-y-3">
          <div>
            <span className="block text-xs font-medium text-fg mb-1.5">3) Pilar Neraca Utama</span>
            <div className="grid grid-cols-3 gap-1.5">
              {PILAR_OPTIONS.map((p) => {
                const active = pilarUtama === p.value;
                return (
                  <button
                    type="button"
                    key={p.value}
                    onClick={() => {
                      setPilarUtama(p.value);
                      setRawKategoriTujuanId("");
                    }}
                    className={`btn py-1 px-2 text-xs font-medium min-h-0 ${
                      active ? "btn-primary ring-1 ring-focus" : "btn-ghost"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="kategori-utama" className="block text-xs font-medium text-fg mb-1">
              4) Akun Neraca Utama (Kategori Tujuan) <span className="text-bad">*</span>
            </label>
            <Select
              id="kategori-utama"
              value={kategoriTujuanId}
              onChange={(e) => setRawKategoriTujuanId(e.target.value)}
              className="field"
            >
              {selectableUtama.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama} ({k.kategoriNeraca})
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label htmlFor="target-value" className="block text-xs font-medium text-muted mb-1">
              Label Kategori / Lini Bisnis (Opsional)
            </label>
            <input
              id="target-value"
              type="text"
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              placeholder={placeholderTargetValue}
              className="field text-xs"
            />
          </div>
        </div>

        {/* 5. Logika Perhitungan */}
        <div>
          <label htmlFor="logika-perhitungan" className="block text-xs font-medium text-fg mb-1">
            5) Logika Perhitungan Neraca
          </label>
          <Select
            id="logika-perhitungan"
            value={logika}
            onChange={(e) => setLogika(e.target.value as LogikaRule)}
            className="field text-xs"
          >
            {LOGIKA_OPTIONS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </Select>
        </div>

        {/* 6 & 7. Pilar & Kategori Terdampak (2 Sisi) */}
        {logika !== "TIDAK_BERPENGARUH" && (
          <div className="p-3 rounded-[var(--radius-ctl)] border border-line bg-info/5 space-y-3 animate-in fade-in duration-150">
            <div>
              <span className="block text-xs font-medium text-fg mb-1.5">6) Pilar Akun Terdampak</span>
              <div className="grid grid-cols-3 gap-1.5">
                {PILAR_OPTIONS.map((p) => {
                  const active = pilarTerdampak === p.value;
                  return (
                    <button
                      type="button"
                      key={p.value}
                      onClick={() => {
                        setPilarTerdampak(p.value);
                        setRawKategoriTerdampakId("");
                      }}
                      className={`btn py-1 px-2 text-xs font-medium min-h-0 ${
                        active ? "btn-primary ring-1 ring-focus" : "btn-ghost"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="kategori-terdampak" className="block text-xs font-medium text-fg mb-1">
                7) Akun Neraca Terdampak <span className="text-bad">*</span>
              </label>
              <Select
                id="kategori-terdampak"
                value={kategoriTerdampakId}
                onChange={(e) => setRawKategoriTerdampakId(e.target.value)}
                className="field"
              >
                {selectableTerdampak.length === 0 ? (
                  <option value="">— Tidak ada akun lain di pilar ini —</option>
                ) : (
                  selectableTerdampak.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama} ({k.kategoriNeraca})
                    </option>
                  ))
                )}
              </Select>
            </div>
          </div>
        )}

        {/* Priority */}
        <div>
          <label htmlFor="rule-priority" className="block text-xs font-medium text-fg mb-1">
            Prioritas <span className="text-muted font-normal">(makin tinggi makin diutamakan)</span>
          </label>
          <input
            id="rule-priority"
            type="number"
            min="0"
            max="999"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="field"
          />
        </div>

        {errorMsg && (
          <div role="alert" className="p-3 rounded-[var(--radius-ctl)] bg-bad/15 text-bad text-xs">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div role="status" className="p-3 rounded-[var(--radius-ctl)] bg-ok/15 text-ok text-xs">
            {successMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="btn btn-primary w-full mt-2"
        >
          {saving ? (
            <>
              <Spinner className="size-4" />
              <span>Menyimpan...</span>
            </>
          ) : editingRule ? (
            <>
              <Pencil className="size-4" />
              <span>Simpan Perubahan Aturan</span>
            </>
          ) : (
            <>
              <Plus className="size-4" />
              <span>Tambah Aturan Baru</span>
            </>
          )}
        </button>
      </form>
      )}
    </div>
  );
}
