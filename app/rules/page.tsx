"use client";

import AppShell from "@/components/AppShell";
import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Loader2,
  Search,
  Tag,
  TrendingUp,
  TrendingDown,
  Boxes,
  Landmark,
  Pencil,
  X,
  ArrowRight,
  Scale,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────

type UploadType = "PEMASUKAN" | "PENGELUARAN" | "ASET" | "LIABILITAS";
type NeracaKategori = "ASET" | "LIABILITAS" | "EKUITAS";
type LogikaPerhitungan =
  | "TIDAK_BERPENGARUH"
  | "MENAMBAH_KATEGORI_LAIN"
  | "MENGURANGI_KATEGORI_LAIN";

interface Rule {
  id: string;
  keyword: string;
  type: UploadType;
  kategoriNeraca: NeracaKategori;
  kategoriTujuan: string;
  logikaPerhitungan: LogikaPerhitungan;
  kategoriNeracaTerdampak: NeracaKategori | null;
  kategoriTujuanTerdampak: string | null;
  targetValue: string;
  priority: number;
  isActive: boolean;
  createdAt: string;
}

interface KategoriTujuanItem {
  id: string;
  nama: string;
  kategoriNeraca: NeracaKategori;
  saldoNormal: "DEBIT" | "KREDIT";
  isSistem: boolean;
  aktif: boolean;
}

// ─── Helpers ─────────────────────────────────────────────

const TYPE_CONFIG: Record<
  UploadType,
  { label: string; color: string; icon: React.ElementType }
> = {
  PEMASUKAN: {
    label: "Pemasukan",
    color: "text-emerald-400 bg-emerald-400/10 border-emerald-500/30",
    icon: TrendingUp,
  },
  PENGELUARAN: {
    label: "Pengeluaran",
    color: "text-rose-400 bg-rose-400/10 border-rose-500/30",
    icon: TrendingDown,
  },
  ASET: {
    label: "Aset",
    color: "text-blue-400 bg-blue-400/10 border-blue-500/30",
    icon: Boxes,
  },
  LIABILITAS: {
    label: "Liabilitas",
    color: "text-orange-400 bg-orange-400/10 border-orange-500/30",
    icon: Landmark,
  },
};

const NERACA_CONFIG: Record<
  NeracaKategori,
  { label: string; color: string }
> = {
  ASET: {
    label: "Aset",
    color: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  },
  LIABILITAS: {
    label: "Liabilitas",
    color: "text-orange-400 bg-orange-500/10 border-orange-500/20",
  },
  EKUITAS: {
    label: "Ekuitas",
    color: "text-purple-400 bg-purple-500/10 border-purple-500/20",
  },
};

const LOGIKA_CONFIG: Record<
  LogikaPerhitungan,
  { label: string; shortLabel: string; color: string }
> = {
  TIDAK_BERPENGARUH: {
    label: "Tidak berpengaruh ke kategori lain",
    shortLabel: "Tidak Berpengaruh",
    color: "text-gray-400 bg-gray-500/10 border-gray-500/20",
  },
  MENAMBAH_KATEGORI_LAIN: {
    label: "Menambah kategori lain (+)",
    shortLabel: "+ Menambah Kategori Lain",
    color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  },
  MENGURANGI_KATEGORI_LAIN: {
    label: "Mengurangi kategori lain (-)",
    shortLabel: "- Mengurangi Kategori Lain",
    color: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  },
};

const FILTER_TABS: { label: string; value: "ALL" | UploadType }[] = [
  { label: "Semua", value: "ALL" },
  { label: "Pemasukan", value: "PEMASUKAN" },
  { label: "Pengeluaran", value: "PENGELUARAN" },
  { label: "Aset", value: "ASET" },
  { label: "Liabilitas", value: "LIABILITAS" },
];

function isReadOnlyLaba(nama: string) {
  const n = nama.trim().toLowerCase();
  return n === "laba (rugi) berjalan" || n === "laba berjalan";
}

// ─── Main Page ────────────────────────────────────────────

export default function RulesPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [kategoriList, setKategoriList] = useState<KategoriTujuanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | UploadType>("ALL");
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);

  // 7-Field Form state (+ targetValue & priority)
  const [form, setForm] = useState({
    keyword: "",
    type: "PENGELUARAN" as UploadType,
    kategoriNeraca: "ASET" as NeracaKategori,
    kategoriTujuan: "Kas Berjalan",
    logikaPerhitungan: "TIDAK_BERPENGARUH" as LogikaPerhitungan,
    kategoriNeracaTerdampak: "LIABILITAS" as NeracaKategori,
    kategoriTujuanTerdampak: "",
    targetValue: "",
    priority: "0",
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [rulesRes, katRes] = await Promise.all([
        fetch("/api/rules"),
        fetch("/api/kategori-tujuan?aktif=true"),
      ]);
      if (rulesRes.ok) setRules(await rulesRes.json());
      if (katRes.ok) setKategoriList(await katRes.json());
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch data dari API — perlu tetap di useEffect (bukan compile-time derivable). Migrasi ke SWR/TanStack Query adalah perbaikan arsitektural yang didokumentasikan Next.js untuk benar-benar menghilangkan warning ini; disuppress untuk sementara.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, [fetchData]);

  // Daftar kategori tujuan aktif per pilar (kecuali Laba (Rugi) Berjalan yang bersifat read-only)
  const selectableKategoriUtama = kategoriList.filter(
    (k) =>
      k.aktif &&
      k.kategoriNeraca === form.kategoriNeraca &&
      !isReadOnlyLaba(k.nama)
  );

  const selectableKategoriTerdampak = kategoriList.filter(
    (k) =>
      k.aktif &&
      k.kategoriNeraca === form.kategoriNeracaTerdampak &&
      !isReadOnlyLaba(k.nama) &&
      !(
        form.kategoriNeraca === form.kategoriNeracaTerdampak &&
        k.nama.toLowerCase() === form.kategoriTujuan.toLowerCase()
      )
  );

  // Pastikan pilihan dropdown kategoriTujuan tetap sinkron saat pilar berubah.
  // Dihitung & diterapkan saat render (bukan di useEffect): setiap panggilan setForm
  // dibungkus kondisi `!exists`, sehingga begitu diterapkan kondisinya langsung false
  // pada render berikutnya (tidak ada infinite loop), sesuai pola resmi React untuk
  // "menyesuaikan state ketika sebuah prop berubah" (https://react.dev/learn/you-might-not-need-an-effect).
  if (selectableKategoriUtama.length > 0) {
    const exists = selectableKategoriUtama.some(
      (k) => k.nama === form.kategoriTujuan
    );
    if (!exists) {
      setForm((f) => ({
        ...f,
        kategoriTujuan: selectableKategoriUtama[0].nama,
      }));
    }
  }

  if (form.logikaPerhitungan !== "TIDAK_BERPENGARUH") {
    if (selectableKategoriTerdampak.length > 0) {
      const existsTerdampak = selectableKategoriTerdampak.some(
        (k) => k.nama === form.kategoriTujuanTerdampak
      );
      if (!existsTerdampak) {
        setForm((f) => ({
          ...f,
          kategoriTujuanTerdampak: selectableKategoriTerdampak[0].nama,
        }));
      }
    } else if (form.kategoriTujuanTerdampak !== "") {
      setForm((f) => ({ ...f, kategoriTujuanTerdampak: "" }));
    }
  }

  const resetForm = () => {
    setEditingRuleId(null);
    setFormError("");
    setForm({
      keyword: "",
      type: "PENGELUARAN",
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      logikaPerhitungan: "TIDAK_BERPENGARUH",
      kategoriNeracaTerdampak: "LIABILITAS",
      kategoriTujuanTerdampak: "",
      targetValue: "",
      priority: "0",
    });
  };

  const handleEditClick = (rule: Rule) => {
    setEditingRuleId(rule.id);
    setFormError("");
    setFormSuccess("");
    setForm({
      keyword: rule.keyword,
      type: rule.type,
      kategoriNeraca: rule.kategoriNeraca ?? "ASET",
      kategoriTujuan: rule.kategoriTujuan ?? "Kas Berjalan",
      logikaPerhitungan: rule.logikaPerhitungan ?? "TIDAK_BERPENGARUH",
      kategoriNeracaTerdampak: rule.kategoriNeracaTerdampak ?? "LIABILITAS",
      kategoriTujuanTerdampak: rule.kategoriTujuanTerdampak ?? "",
      targetValue: rule.targetValue,
      priority: String(rule.priority ?? 0),
    });
  };

  // Filter + search
  const visible = rules.filter((r) => {
    if (filter !== "ALL" && r.type !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        r.keyword.toLowerCase().includes(q) ||
        r.targetValue.toLowerCase().includes(q) ||
        (r.kategoriTujuan ?? "").toLowerCase().includes(q) ||
        (r.kategoriTujuanTerdampak ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    const effectiveTargetValue =
      form.targetValue.trim() ||
      (form.logikaPerhitungan !== "TIDAK_BERPENGARUH" &&
      form.kategoriTujuanTerdampak
        ? form.kategoriTujuanTerdampak
        : form.kategoriTujuan);

    if (!form.keyword.trim() || !effectiveTargetValue.trim()) {
      setFormError("Keyword dan Kategori Tujuan wajib diisi.");
      return;
    }

    if (
      form.logikaPerhitungan !== "TIDAK_BERPENGARUH" &&
      !form.kategoriTujuanTerdampak
    ) {
      setFormError(
        "Kategori Tujuan Terdampak wajib dipilih jika logika perhitungan bukan Tidak Berpengaruh."
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...(editingRuleId ? { id: editingRuleId } : {}),
        keyword: form.keyword.trim(),
        type: form.type,
        kategoriNeraca: form.kategoriNeraca,
        kategoriTujuan: form.kategoriTujuan,
        logikaPerhitungan: form.logikaPerhitungan,
        kategoriNeracaTerdampak:
          form.logikaPerhitungan !== "TIDAK_BERPENGARUH"
            ? form.kategoriNeracaTerdampak
            : null,
        kategoriTujuanTerdampak:
          form.logikaPerhitungan !== "TIDAK_BERPENGARUH"
            ? form.kategoriTujuanTerdampak
            : null,
        targetValue: effectiveTargetValue.trim(),
        priority: form.priority,
      };

      const res = await fetch("/api/rules", {
        method: editingRuleId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const msg = editingRuleId
          ? "Aturan kategorisasi berhasil diperbarui."
          : "Aturan kategorisasi baru berhasil ditambahkan.";
        resetForm();
        setFormSuccess(msg);
        setTimeout(() => setFormSuccess(""), 4000);
        fetchData();
      } else {
        const d = await res.json();
        setFormError(d.error ?? "Gagal menyimpan rule.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setDeleting(id);
    try {
      await fetch(`/api/rules?id=${id}`, { method: "DELETE" });
      setRules((prev) => prev.filter((r) => r.id !== id));
      if (editingRuleId === id) resetForm();
    } finally {
      setDeleting(null);
    }
  }

  async function handleToggle(rule: Rule) {
    setToggling(rule.id);
    try {
      const res = await fetch("/api/rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rule.id, isActive: !rule.isActive }),
      });
      if (res.ok) {
        const updated = await res.json();
        setRules((prev) => prev.map((r) => (r.id === rule.id ? updated : r)));
      }
    } finally {
      setToggling(null);
    }
  }

  return (
    <AppShell
      title="Aturan Kategorisasi (7 Field Neraca)"
      description="Klasifikasikan pemasukan dan pengeluaran ke pilar Aset, Liabilitas, atau Ekuitas beserta efek perhitungan 2-sisi"
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* ── Form Tambah / Edit Rule (7 Field) ───────────────── */}
        <div className="xl:col-span-4 bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between">
            <div className="flex items-center gap-2">
              {editingRuleId ? (
                <Pencil className="w-4 h-4 text-amber-400" />
              ) : (
                <Plus className="w-4 h-4 text-blue-400" />
              )}
              <p className="text-sm font-semibold text-white">
                {editingRuleId ? "Edit Aturan Kategorisasi" : "Tambah Rule Baru"}
              </p>
            </div>
            {editingRuleId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-gray-400 hover:text-white flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> Batal
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {/* 1) Keyword */}
            <div>
              <label className="block text-xs text-gray-300 font-medium mb-1.5">
                1) Keyword{" "}
                <span className="text-gray-500 font-normal">
                  (dicari di deskripsi/nama transaksi)
                </span>
              </label>
              <input
                type="text"
                value={form.keyword}
                onChange={(e) =>
                  setForm((f) => ({ ...f, keyword: e.target.value }))
                }
                placeholder='cth: "Pinjaman BCA", "Beli Mesin", "Grab"'
                className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-sm rounded-lg px-3 py-2.5 placeholder-gray-600 focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* 2) Tipe */}
            <div>
              <label className="block text-xs text-gray-300 font-medium mb-1.5">
                2) Tipe Transaksi
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  ["PEMASUKAN", "PENGELUARAN", "ASET", "LIABILITAS"] as UploadType[]
                ).map((t) => {
                  const cfg = TYPE_CONFIG[t];
                  return (
                    <button
                      type="button"
                      key={t}
                      onClick={() => setForm((f) => ({ ...f, type: t }))}
                      className={`py-2 px-2 rounded-lg text-[11px] font-semibold transition-colors border cursor-pointer ${
                        form.type === t
                          ? cfg.color
                          : "text-gray-500 border-[#1e293b] hover:text-gray-300"
                      }`}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3) Kategori Neraca Keseimbangan */}
            <div>
              <label className="block text-xs text-gray-300 font-medium mb-1.5">
                3) Kategori Neraca Keseimbangan
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["ASET", "LIABILITAS", "EKUITAS"] as NeracaKategori[]).map(
                  (nk) => {
                    const cfg = NERACA_CONFIG[nk];
                    return (
                      <button
                        type="button"
                        key={nk}
                        onClick={() =>
                          setForm((f) => ({ ...f, kategoriNeraca: nk }))
                        }
                        className={`py-2 rounded-lg text-xs font-semibold transition-colors border cursor-pointer ${
                          form.kategoriNeraca === nk
                            ? cfg.color
                            : "text-gray-500 border-[#1e293b] hover:text-gray-300"
                        }`}
                      >
                        {cfg.label}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* 4) Kategori Tujuan Utama + Label Kategori Operasional */}
            <div className="space-y-3 bg-[#0b1016]/60 border border-[#1e293b] rounded-lg p-3.5">
              <div>
                <label className="block text-xs text-gray-300 font-medium mb-1.5">
                  4) Kategori Tujuan (Akun Neraca Utama)
                </label>
                <select
                  value={form.kategoriTujuan}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, kategoriTujuan: e.target.value }))
                  }
                  className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500"
                >
                  {selectableKategoriUtama.map((k) => (
                    <option key={k.id} value={k.nama}>
                      {k.nama} ({k.kategoriNeraca})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-gray-400 mb-1">
                  Label Field Kategori / Lini Bisnis{" "}
                  <span className="text-gray-500">
                    (cth: Beban Sewa, Transport, Shopee, Hutang Bank)
                  </span>
                </label>
                <input
                  type="text"
                  value={form.targetValue}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, targetValue: e.target.value }))
                  }
                  placeholder={`Kosongkan untuk otomatis memakai "${
                    form.logikaPerhitungan !== "TIDAK_BERPENGARUH" &&
                    form.kategoriTujuanTerdampak
                      ? form.kategoriTujuanTerdampak
                      : form.kategoriTujuan
                  }"`}
                  className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-xs rounded-lg px-3 py-2 placeholder-gray-600 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* 5) Logika Perhitungan Sistem */}
            <div>
              <label className="block text-xs text-gray-300 font-medium mb-1.5">
                5) Logika Perhitungan Sistem
              </label>
              <select
                value={form.logikaPerhitungan}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    logikaPerhitungan: e.target.value as LogikaPerhitungan,
                  }))
                }
                className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500"
              >
                {(
                  Object.keys(LOGIKA_CONFIG) as LogikaPerhitungan[]
                ).map((lg) => (
                  <option key={lg} value={lg}>
                    {LOGIKA_CONFIG[lg].label}
                  </option>
                ))}
              </select>
            </div>

            {/* 6) & 7) Kategori Neraca Terdampak & Kategori Tujuan Terdampak */}
            <div
              className={`space-y-3 rounded-lg p-3.5 border transition-opacity ${
                form.logikaPerhitungan === "TIDAK_BERPENGARUH"
                  ? "bg-[#0b1016]/30 border-[#1e293b]/50 opacity-50"
                  : "bg-blue-500/5 border-blue-500/20"
              }`}
            >
              <div>
                <label className="block text-xs text-gray-300 font-medium mb-1.5">
                  6) Kategori Neraca Terdampak
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["ASET", "LIABILITAS", "EKUITAS"] as NeracaKategori[]).map(
                    (nk) => {
                      const cfg = NERACA_CONFIG[nk];
                      const active =
                        form.logikaPerhitungan !== "TIDAK_BERPENGARUH" &&
                        form.kategoriNeracaTerdampak === nk;
                      return (
                        <button
                          type="button"
                          key={nk}
                          disabled={
                            form.logikaPerhitungan === "TIDAK_BERPENGARUH"
                          }
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              kategoriNeracaTerdampak: nk,
                            }))
                          }
                          className={`py-2 rounded-lg text-xs font-semibold transition-colors border cursor-pointer disabled:cursor-not-allowed ${
                            active
                              ? cfg.color
                              : "text-gray-500 border-[#1e293b] hover:text-gray-300"
                          }`}
                        >
                          {cfg.label}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs text-gray-300 font-medium mb-1.5">
                  7) Kategori Tujuan Terdampak
                </label>
                <select
                  disabled={form.logikaPerhitungan === "TIDAK_BERPENGARUH"}
                  value={
                    form.logikaPerhitungan === "TIDAK_BERPENGARUH"
                      ? ""
                      : form.kategoriTujuanTerdampak
                  }
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      kategoriTujuanTerdampak: e.target.value,
                    }))
                  }
                  className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500 disabled:cursor-not-allowed"
                >
                  {form.logikaPerhitungan === "TIDAK_BERPENGARUH" ? (
                    <option value="">
                      — Tidak ada kategori terdampak —
                    </option>
                  ) : selectableKategoriTerdampak.length === 0 ? (
                    <option value="">
                      — Tidak ada kategori lain di pilar ini —
                    </option>
                  ) : (
                    selectableKategoriTerdampak.map((k) => (
                      <option key={k.id} value={k.nama}>
                        {k.nama} ({k.kategoriNeraca})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Priority */}
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">
                Prioritas{" "}
                <span className="text-gray-600">
                  (lebih tinggi = lebih diutamakan)
                </span>
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={form.priority}
                onChange={(e) =>
                  setForm((f) => ({ ...f, priority: e.target.value }))
                }
                className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500"
              />
            </div>

            {formError && (
              <p className="text-xs text-rose-400 bg-rose-400/10 border border-rose-500/20 px-3 py-2 rounded-lg">
                {formError}
              </p>
            )}

            {formSuccess && (
              <p className="text-xs text-emerald-400 bg-emerald-400/10 border border-emerald-500/20 px-3 py-2 rounded-lg">
                {formSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : editingRuleId ? (
                <Pencil className="w-4 h-4" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              {saving
                ? "Menyimpan..."
                : editingRuleId
                ? "Simpan Perubahan Rule"
                : "Tambah Rule"}
            </button>
          </form>

          {/* Info box */}
          <div className="px-5 pb-5">
            <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-3 text-xs text-blue-300 leading-relaxed space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5" /> Cara Kerja Jurnal 2-Sisi:
              </p>
              <p>
                Saat upload Pemasukan/Pengeluaran, transaksi akan dicatat ke{" "}
                <strong>Kategori Tujuan Utama</strong> (misal:{" "}
                <em>Kas Berjalan</em>). Bila <strong>Logika Perhitungan</strong>{" "}
                dipilih menambah/mengurangi kategori lain, sistem otomatis
                mencatat jurnal penyeimbang ke{" "}
                <strong>Kategori Tujuan Terdampak</strong> (misal:{" "}
                <em>Hutang Bank</em> atau <em>Aset Tetap</em>).
              </p>
            </div>
          </div>
        </div>

        {/* ── Daftar Rules (7 Field) ───────────────────────────── */}
        <div className="xl:col-span-8 bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1e293b] flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-gray-400" />
              <p className="text-sm font-semibold text-white">
                Daftar Aturan Kategorisasi{" "}
                <span className="text-gray-500 font-normal text-xs">
                  ({visible.length} rules)
                </span>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {/* Filter tabs */}
              <div className="flex gap-1">
                {FILTER_TABS.map((tab) => (
                  <button
                    key={tab.value}
                    onClick={() => setFilter(tab.value)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      filter === tab.value
                        ? "bg-[#1a222f] text-white"
                        : "text-gray-500 hover:text-gray-300"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari keyword / kategori..."
                  className="bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-7 pr-3 py-1.5 focus:outline-none focus:border-blue-500 w-44"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16 gap-2 text-gray-500">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Memuat rules...</span>
            </div>
          ) : visible.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-600">
              <Tag className="w-8 h-8 mb-2" />
              <p className="text-sm">Belum ada rules yang ditemukan.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#1e293b]">
                    <th className="text-left px-4 py-3 text-gray-400 font-medium">
                      1) Keyword & 2) Tipe
                    </th>
                    <th className="text-left px-3 py-3 text-gray-400 font-medium">
                      3) Neraca & 4) Kategori Tujuan
                    </th>
                    <th className="text-left px-3 py-3 text-gray-400 font-medium">
                      5) Logika Sistem
                    </th>
                    <th className="text-left px-3 py-3 text-gray-400 font-medium">
                      6) Neraca & 7) Tujuan Terdampak
                    </th>
                    <th className="text-center px-2 py-3 text-gray-400 font-medium">
                      Prio
                    </th>
                    <th className="text-center px-2 py-3 text-gray-400 font-medium">
                      Aktif
                    </th>
                    <th className="text-center px-3 py-3 text-gray-400 font-medium">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((rule) => {
                    const cfg = TYPE_CONFIG[rule.type] ?? TYPE_CONFIG.PENGELUARAN;
                    const neracaUtamaCfg =
                      NERACA_CONFIG[rule.kategoriNeraca ?? "ASET"];
                    const logikaCfg =
                      LOGIKA_CONFIG[
                        rule.logikaPerhitungan ?? "TIDAK_BERPENGARUH"
                      ];
                    const hasTerdampak =
                      rule.logikaPerhitungan &&
                      rule.logikaPerhitungan !== "TIDAK_BERPENGARUH" &&
                      rule.kategoriNeracaTerdampak &&
                      rule.kategoriTujuanTerdampak;
                    const neracaTerdampakCfg = rule.kategoriNeracaTerdampak
                      ? NERACA_CONFIG[rule.kategoriNeracaTerdampak]
                      : null;

                    return (
                      <tr
                        key={rule.id}
                        className={`border-b border-[#1e293b]/60 hover:bg-[#1a222f] transition-colors ${
                          !rule.isActive ? "opacity-40" : ""
                        }`}
                      >
                        {/* 1) Keyword & 2) Tipe */}
                        <td className="px-4 py-3">
                          <div className="font-mono text-white font-semibold">
                            {rule.keyword}
                          </div>
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-semibold border ${cfg.color}`}
                          >
                            {cfg.label}
                          </span>
                        </td>

                        {/* 3) Neraca Utama & 4) Kategori Tujuan */}
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${neracaUtamaCfg.color}`}
                            >
                              {neracaUtamaCfg.label}
                            </span>
                            <ArrowRight className="w-3 h-3 text-gray-600" />
                            <span className="text-gray-200 font-medium">
                              {rule.kategoriTujuan || "Kas Berjalan"}
                            </span>
                          </div>
                          {rule.targetValue && (
                            <p className="text-[11px] text-gray-400 mt-1 truncate max-w-[200px]">
                              Field:{" "}
                              <span className="text-gray-300">
                                {rule.targetValue}
                              </span>
                            </p>
                          )}
                        </td>

                        {/* 5) Logika Perhitungan */}
                        <td className="px-3 py-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${logikaCfg.color}`}
                          >
                            {logikaCfg.shortLabel}
                          </span>
                        </td>

                        {/* 6) Neraca Terdampak & 7) Kategori Tujuan Terdampak */}
                        <td className="px-3 py-3">
                          {hasTerdampak && neracaTerdampakCfg ? (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${neracaTerdampakCfg.color}`}
                              >
                                {neracaTerdampakCfg.label}
                              </span>
                              <ArrowRight className="w-3 h-3 text-gray-600" />
                              <span className="text-white font-medium">
                                {rule.kategoriTujuanTerdampak}
                              </span>
                            </div>
                          ) : (
                            <span className="text-gray-600">—</span>
                          )}
                        </td>

                        {/* Prioritas */}
                        <td className="px-2 py-3 text-center text-gray-400">
                          {rule.priority}
                        </td>

                        {/* Toggle Aktif */}
                        <td className="px-2 py-3 text-center">
                          <button
                            onClick={() => handleToggle(rule)}
                            disabled={toggling === rule.id}
                            className="text-gray-500 hover:text-white transition-colors cursor-pointer"
                          >
                            {toggling === rule.id ? (
                              <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                            ) : rule.isActive ? (
                              <ToggleRight className="w-5 h-5 text-emerald-400 mx-auto" />
                            ) : (
                              <ToggleLeft className="w-5 h-5 mx-auto" />
                            )}
                          </button>
                        </td>

                        {/* Aksi Edit & Hapus */}
                        <td className="px-3 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleEditClick(rule)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-blue-400 hover:bg-blue-400/10 transition-colors cursor-pointer"
                              title="Edit Rule"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(rule.id)}
                              disabled={deleting === rule.id}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-rose-400 hover:bg-rose-400/10 transition-colors cursor-pointer"
                              title="Hapus Rule"
                            >
                              {deleting === rule.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
