import React, { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchInvoiceById } from "@/lib/queries/booking";
import InvoiceDetailClient from "@/components/invoice/InvoiceDetailClient";

export const metadata = {
  title: "Invoice Tagihan | Iluxy Creative Padang",
  description:
    "Lembar tagihan resmi pemesanan jasa fotografi Iluxy Creative Studio Padang.",
};

function InvoiceSkeleton() {
  return (
    <div className="w-full max-w-4xl mx-auto space-y-6 animate-pulse">
      <div className="h-6 w-48 bg-neutral-900 rounded-xl" />
      <div className="h-[520px] bg-neutral-900/60 rounded-3xl border border-white/5" />
    </div>
  );
}

async function InvoiceContent({ params }) {
  await connection();
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?redirect=/invoice/${id}`);
  }

  // RLS restricts invoices to their owner or admin; auth already checked above.
  const invoice = await fetchInvoiceById(supabase, id);

  if (!invoice) {
    notFound();
  }

  return <InvoiceDetailClient invoice={invoice} />;
}

export default function InvoicePage({ params }) {
  return (
    <section className="min-h-screen bg-[#0A0A0E] text-neutral-100 pt-8 pb-24 px-4 sm:px-6 lg:px-8 relative overflow-hidden print:min-h-0 print:bg-white print:text-neutral-950 print:p-0 print:overflow-visible">
      {/* Background Ambient Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-amber-500/5 blur-[120px] pointer-events-none rounded-full print:hidden" />

      <div className="relative z-10">
        <Suspense fallback={<InvoiceSkeleton />}>
          <InvoiceContent params={params} />
        </Suspense>
      </div>
    </section>
  );
}
