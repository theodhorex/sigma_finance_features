"use client";

import { useState, useMemo } from "react";
import type {
  KategoriTujuanRingkas,
  RuleDetail,
  RuleDetailRingkas,
  TipeUploadRule,
} from "@/lib/types/rules";
import RuleForm from "./RuleForm";
import RuleTable from "./RuleTable";
import DeleteConfirmDialog from "./DeleteConfirmDialog";

interface RulesManagerProps {
  initialRules: RuleDetailRingkas[];
  kategoriOptions: KategoriTujuanRingkas[];
}

export default function RulesManager({
  initialRules,
  kategoriOptions,
}: RulesManagerProps) {
  const [rules, setRules] = useState<RuleDetailRingkas[]>(initialRules);
  const [filterType, setFilterType] = useState<TipeUploadRule | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RuleDetailRingkas | null>(null);
  const [deletingRule, setDeletingRule] = useState<RuleDetailRingkas | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Filtered rules
  const visibleRules = useMemo(() => {
    return rules.filter((r) => {
      if (filterType !== "ALL" && r.type !== filterType) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesKeyword = r.keyword.toLowerCase().includes(q);
        const matchesTarget = r.targetValue.toLowerCase().includes(q);
        const matchesUtama = r.kategoriTujuan.nama.toLowerCase().includes(q);
        const matchesTerdampak = r.kategoriTujuanTerdampak?.nama.toLowerCase().includes(q);
        return matchesKeyword || matchesTarget || matchesUtama || matchesTerdampak;
      }
      return true;
    });
  }, [rules, filterType, searchQuery]);

  const handleSuccess = (savedRule: RuleDetail, isEdit: boolean) => {
    setActionError(null);
    if (isEdit) {
      setRules((prev) => prev.map((r) => (r.id === savedRule.id ? savedRule : r)));
      setEditingRule(null);
      setIsFormOpen(false);
    } else {
      setRules((prev) => [savedRule, ...prev]);
      setIsFormOpen(false);
    }
  };

  const handleCancelEdit = () => {
    setEditingRule(null);
    setActionError(null);
    setIsFormOpen(false);
  };

  const handleEdit = (rule: RuleDetailRingkas) => {
    setEditingRule(rule);
    setIsFormOpen(true);
    setActionError(null);
    // Smooth scroll to form if on mobile/smaller screens
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteClick = (rule: RuleDetailRingkas) => {
    setDeletingRule(rule);
    setActionError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingRule) return;
    setIsDeleting(true);
    setActionError(null);

    try {
      const res = await fetch(`/api/rules-kategori?id=${encodeURIComponent(deletingRule.id)}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const d = await res.json();
        setActionError(d.error || "Gagal menghapus aturan.");
        return;
      }

      setRules((prev) => prev.filter((r) => r.id !== deletingRule.id));
      if (editingRule?.id === deletingRule.id) {
        setEditingRule(null);
      }
      setDeletingRule(null);
    } catch {
      setActionError("Terjadi gangguan jaringan saat menghapus aturan.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleActive = async (rule: RuleDetailRingkas) => {
    setTogglingId(rule.id);
    setActionError(null);

    try {
      const res = await fetch("/api/rules-kategori", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rule.id, isActive: !rule.isActive }),
      });

      const updated = await res.json();
      if (!res.ok) {
        setActionError(updated.error || "Gagal memperbarui status aturan.");
        return;
      }

      setRules((prev) => prev.map((r) => (r.id === rule.id ? updated : r)));
      if (editingRule?.id === rule.id) {
        setEditingRule(updated);
      }
    } catch {
      setActionError("Terjadi gangguan jaringan saat mengubah status aturan.");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <>
      {actionError && (
        <div role="alert" className="p-3.5 rounded-[var(--radius-ctl)] bg-bad/15 text-bad text-xs">
          {actionError}
        </div>
      )}

      <div className="space-y-6">
        {/* Form Col (Folded panel) */}
        <RuleForm
          key={editingRule?.id ?? "new"}
          kategoriList={kategoriOptions}
          editingRule={editingRule}
          isOpen={isFormOpen}
          onToggleOpen={() => setIsFormOpen((prev) => !prev)}
          onCancelEdit={handleCancelEdit}
          onSuccess={handleSuccess}
        />

        {/* Table Col (Full width) */}
        <RuleTable
          rules={visibleRules}
          filterType={filterType}
          searchQuery={searchQuery}
          onFilterChange={setFilterType}
          onSearchChange={setSearchQuery}
          onEdit={handleEdit}
          onDeleteClick={handleDeleteClick}
          onToggleActive={handleToggleActive}
          togglingId={togglingId}
        />
      </div>

      <DeleteConfirmDialog
        rule={deletingRule}
        isOpen={!!deletingRule}
        isDeleting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingRule(null)}
      />
    </>
  );
}
