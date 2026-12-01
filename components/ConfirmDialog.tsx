"use client";

import { useEffect, useRef } from "react";

// Pop-up de confirmação. O <dialog> nativo cuida do foco, da tecla Esc e do fundo.
export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-text"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-line bg-surface p-5 text-ink shadow-[0_18px_40px_rgba(6,26,43,0.3)] backdrop:bg-tinta/60"
    >
      <h2 id="confirm-title" className="text-lg font-bold">
        {title}
      </h2>
      <p id="confirm-text" className="mt-2 text-sm leading-relaxed text-muted">
        {text}
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="h-10 cursor-pointer rounded-xl border border-line px-4 text-sm font-semibold transition hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="h-10 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-tinta transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
