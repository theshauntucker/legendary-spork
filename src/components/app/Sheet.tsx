"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import Portal from "./Portal";

/** A bottom sheet on phones, a centered panel on wide screens. */
export default function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  // Kept in a ref so a new inline onClose on every render does not re-run the
  // effect below and pull focus out of whatever the person is typing in.
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      before?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return (
    <Portal>
    <div className="rx-sheet" role="presentation" onClick={onClose} data-print-hide>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="rx-sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="rx-h2">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="app-icon-btn -mr-2"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
    </Portal>
  );
}
