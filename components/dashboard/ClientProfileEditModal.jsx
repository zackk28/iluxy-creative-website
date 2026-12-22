"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Pencil } from "lucide-react";

// Radix Dialog is only needed after the user opens the edit modal.
const ClientProfileEditFormModal = dynamic(
  () => import("./ClientProfileEditFormModal"),
  { ssr: false }
);

export default function ClientProfileEditModal({ profile }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        data-slot="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-7 shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-neutral-900/80 px-2.5 text-xs font-medium text-neutral-200 transition-all outline-none select-none hover:border-amber-500/40 hover:bg-neutral-800 hover:text-white focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
      >
        <Pencil className="size-3.5" />
        <span>Edit Profil</span>
      </button>

      {open && (
        <ClientProfileEditFormModal
          open={open}
          onOpenChange={setOpen}
          profile={profile}
        />
      )}
    </>
  );
}
