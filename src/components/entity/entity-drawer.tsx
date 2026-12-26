"use client";
import type { ReactNode } from "react";
import { useRef } from "react";

export function EntityDrawer({
  title,
  children,
  triggerLabel = "Pikakatselu",
}: {
  title: string;
  children: ReactNode;
  triggerLabel?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="min-h-11 rounded border px-3"
        onClick={() => dialog.current?.showModal()}
      >
        {triggerLabel}
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        onClose={() => trigger.current?.focus()}
        className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full max-w-lg overflow-y-auto bg-background text-foreground p-5 backdrop:bg-black/50"
      >
        <header className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button type="button" className="min-h-11 rounded border px-3" onClick={() => dialog.current?.close()}>
            Sulje
          </button>
        </header>
        <div className="mt-4">{children}</div>
      </dialog>
    </>
  );
}
