"use client";

import AppShell from "@/components/AppShell";
import { useState, useEffect, useCallback } from "react";
import {
  Plus, Trash2, ToggleLeft, ToggleRight, Loader2,
  Search, Tag, TrendingUp, TrendingDown, Boxes, Landmark,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────

type UploadType = "PEMASUKAN" | "PENGELUARAN" | "ASET" | "LIABILITAS";

interface Rule {
  id: string;
  keyword: string;
  type: UploadType;
  targetValue: string;
  priority: number;
  isActive: boolean;
  createdAt: string;
}

// ─── Helpers ─────────────────────────────────────────────

const TYPE_CONFIG = {
  PEMASUKAN: { label: "Pemasukan", color: "text-emerald-400 bg-emerald-400/10", icon: TrendingUp },
  PENGELUARAN: { label: "Pengeluaran", color: "text-rose-400 bg-rose-400/10", icon: TrendingDown },
  ASET: { label: "Aset", color: "text-blue-400 bg-blue-400/10", icon: Boxes },
  LIABILITAS: { label: "Liabilitas", color: "text-orange-400 bg-orange-400/10", icon: Landmark },
};

const FILTER_TABS: { label: string; value: "ALL" | UploadType }[] = [
  { label: "Semua", value: "ALL" },
  { label: "Pemasukan", value: "PEMASUKAN" },
  { label: "Pengeluaran", value: "PENGELUARAN" },
  { label: "Aset", value: "ASET" },
  { label: "Liabilitas", value: "LIABILITAS" },
];

// ─── Main Page ────────────────────────────────────────────

export default function RulesPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | UploadType>("ALL");
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);

  // Form state
  const [form, setForm] = useState({
    keyword: "",
    type: "PENGELUARAN" as UploadType,
    targetValue: "",
    priority: "0",
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const fetchRules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/rules");
      if (res.ok) setRules(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchRules(); }, [fetchRules]);

  // Filter + search
  const visible = rules.filter((r) => {
    if (filter !== "ALL" && r.type !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      return r.keyword.toLowerCase().includes(q) || r.targetValue.toLowerCase().includes(q);
    }
    return true;
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!form.keyword.trim() || !form.targetValue.trim()) {
      setFormError("Keyword dan Kategori Tujuan wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setForm({ keyword: "", type: "PENGELUARAN", targetValue: "", priority: "0" });
        fetchRules();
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
      title="Aturan Kategorisasi"
      description="Kelola keyword rules untuk auto-kategorisasi transaksi saat upload file"
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">

        {/* ── Form Tambah Rule ───────────────────────── */}
        <div className="xl:col-span-4 bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1e293b] flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-400" />
            <p className="text-sm font-semibold text-white">Tambah Rule Baru</p>
          </div>

          <form onSubmit={handleAdd} className="p-5 space-y-4">
            {/* Tipe */}
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Tipe File</label>
              <div className="flex gap-1.5">
                {(["PENGELUARAN", "PEMASUKAN", "ASET", "LIABILITAS"] as UploadType[]).map((t) => {
                  const cfg = TYPE_CONFIG[t];
                  return (
                    <button
                      type="button"
                      key={t}
                      onClick={() => setForm((f) => ({ ...f, type: t }))}
                      className={`flex-1 py-2 rounded-lg text-[11px] font-semibold transition-colors border ${
                        form.type === t
                          ? `${cfg.color} border-current`
                          : "text-gray-500 border-[#1e293b] hover:text-gray-300"
                      }`}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Keyword */}
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">
                Keyword <span className="text-gray-600">(dicari di kolom deskripsi/nama)</span>
              </label>
              <input
                type="text"
                value={form.keyword}
                onChange={(e) => setForm((f) => ({ ...f, keyword: e.target.value }))}
                placeholder='cth: "Grab", "PLN", "Shopee"'
                className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-sm rounded-lg px-3 py-2.5 placeholder-gray-600 focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Target Value */}
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">
                Kategori Tujuan{" "}
                <span className="text-gray-600">
                  {form.type === "PEMASUKAN" ? "(nilai Lini Bisnis)" : form.type === "LIABILITAS" ? "(nilai Kategori Hutang)" : "(nilai Kategori)"}
                </span>
              </label>
              <input
                type="text"
                value={form.targetValue}
                onChange={(e) => setForm((f) => ({ ...f, targetValue: e.target.value }))}
                placeholder='cth: "Transport & Akomodasi"'
                className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-sm rounded-lg px-3 py-2.5 placeholder-gray-600 focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Priority */}
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">
                Prioritas <span className="text-gray-600">(lebih tinggi = lebih diutamakan)</span>
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500"
              />
            </div>

            {formError && (
              <p className="text-xs text-rose-400 bg-rose-400/10 px-3 py-2 rounded-lg">{formError}</p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {saving ? "Menyimpan..." : "Tambah Rule"}
            </button>
          </form>

          {/* Info box */}
          <div className="px-5 pb-5">
            <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-3 text-xs text-blue-300 leading-relaxed">
              <p className="font-semibold mb-1">💡 Cara kerja:</p>
              <p>Saat upload file, jika kolom <strong>Kategori</strong> (pengeluaran) atau <strong>Lini Bisnis</strong> (pemasukan) <em>kosong</em>, sistem akan mencari keyword ini di kolom deskripsi/nama transaksi dan otomatis mengisinya.</p>
            </div>
          </div>
        </div>

        {/* ── Daftar Rules ───────────────────────────── */}
        <div className="xl:col-span-8 bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1e293b] flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-gray-400" />
              <p className="text-sm font-semibold text-white">
                Daftar Rules{" "}
                <span className="text-gray-500 font-normal text-xs">({visible.length} rules)</span>
              </p>
            </div>

            <div className="flex gap-2">
              {/* Filter tabs */}
              <div className="flex gap-1">
                {FILTER_TABS.map((tab) => (
                  <button
                    key={tab.value}
                    onClick={() => setFilter(tab.value)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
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
                  placeholder="Cari..."
                  className="bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-7 pr-3 py-1.5 focus:outline-none focus:border-blue-500 w-32"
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
                    <th className="text-left px-5 py-3 text-gray-500 font-medium">Keyword</th>
                    <th className="text-left px-3 py-3 text-gray-500 font-medium">Tipe</th>
                    <th className="text-left px-3 py-3 text-gray-500 font-medium">Kategori Tujuan</th>
                    <th className="text-center px-3 py-3 text-gray-500 font-medium">Prioritas</th>
                    <th className="text-center px-3 py-3 text-gray-500 font-medium">Aktif</th>
                    <th className="text-center px-3 py-3 text-gray-500 font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((rule) => {
                    const cfg = TYPE_CONFIG[rule.type];
                    return (
                      <tr
                        key={rule.id}
                        className={`border-b border-[#1e293b]/60 hover:bg-[#1a222f] transition-colors ${
                          !rule.isActive ? "opacity-40" : ""
                        }`}
                      >
                        <td className="px-5 py-3 font-mono text-white font-medium">
                          {rule.keyword}
                        </td>
                        <td className="px-3 py-3">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${cfg.color}`}>
                            {cfg.label}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-gray-300 max-w-[180px] truncate">
                          {rule.targetValue}
                        </td>
                        <td className="px-3 py-3 text-center text-gray-400">
                          {rule.priority}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            onClick={() => handleToggle(rule)}
                            disabled={toggling === rule.id}
                            className="text-gray-500 hover:text-white transition-colors"
                          >
                            {toggling === rule.id ? (
                              <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                            ) : rule.isActive ? (
                              <ToggleRight className="w-5 h-5 text-emerald-400" />
                            ) : (
                              <ToggleLeft className="w-5 h-5" />
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            onClick={() => handleDelete(rule.id)}
                            disabled={deleting === rule.id}
                            className="p-1.5 rounded-lg text-gray-600 hover:text-rose-400 hover:bg-rose-400/10 transition-colors"
                          >
                            {deleting === rule.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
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
