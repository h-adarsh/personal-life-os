"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Delete",
  loading = false,
}: ConfirmDialogProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={title}
      maxWidthClass="w-[min(26rem,calc(100vw-2rem))]"
      lightDismiss={false}
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--status-err-bg)] text-[var(--status-err)] shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </span>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed pt-0.5">
            {description}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            autoFocus
            disabled={loading}
            onClick={onClose}
            className="h-8 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-60 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="h-8 px-3 rounded-lg bg-[var(--status-err)] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 transition-opacity"
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
