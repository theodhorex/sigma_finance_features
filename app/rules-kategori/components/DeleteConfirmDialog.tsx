"use client";

import { ConfirmationDialog } from "@/app/components/ui/ConfirmationDialog";
import type { RuleDetailRingkas } from "@/lib/types/rules";

interface DeleteConfirmDialogProps {
  rule: RuleDetailRingkas | null;
  isOpen: boolean;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteConfirmDialog({
  rule,
  isOpen,
  isDeleting,
  onConfirm,
  onCancel,
}: DeleteConfirmDialogProps) {
  return (
    <ConfirmationDialog
      isOpen={isOpen && !!rule}
      title="Hapus Aturan Kategorisasi"
      description={
        rule ? (
          <>
            Apakah Anda yakin ingin menghapus aturan untuk kata kunci{" "}
            <strong className="text-fg font-mono">“{rule.keyword}”</strong>? Tindakan ini tidak dapat dibatalkan.
          </>
        ) : (
          ""
        )
      }
      confirmButtonLabel="Hapus Aturan"
      cancelButtonLabel="Batal"
      isProcessing={isDeleting}
      tone="danger"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
