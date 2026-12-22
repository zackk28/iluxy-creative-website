"use client";

import dynamic from "next/dynamic";

function AdminAnalyticsChartSkeleton() {
  return (
    <div className="mb-8 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-3" aria-hidden="true">
      <div className="flex min-h-[520px] flex-col rounded-3xl border border-white/10 bg-neutral-900/60 p-5 backdrop-blur-xl sm:p-6 lg:col-span-2">
        <div className="mb-4 space-y-2">
          <div className="h-5 w-32 animate-pulse rounded-full bg-neutral-800" />
          <div className="h-6 w-64 animate-pulse rounded-lg bg-neutral-800" />
        </div>
        <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-14 animate-pulse rounded-xl border border-white/5 bg-neutral-950/50"
            />
          ))}
        </div>
        <div className="flex-1 animate-pulse rounded-2xl bg-neutral-950/40" />
      </div>
      <div className="flex min-h-[520px] flex-col rounded-3xl border border-white/10 bg-neutral-900/60 p-5 backdrop-blur-xl sm:p-6">
        <div className="mb-4 space-y-2">
          <div className="h-5 w-28 animate-pulse rounded-full bg-neutral-800" />
          <div className="h-6 w-44 animate-pulse rounded-lg bg-neutral-800" />
        </div>
        <div className="flex-1 space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-14 animate-pulse rounded-xl border border-white/5 bg-neutral-950/60"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

const AdminAnalyticsChart = dynamic(() => import("./AdminAnalyticsChart"), {
  ssr: false,
  loading: () => <AdminAnalyticsChartSkeleton />,
});

export default function AdminAnalyticsChartLazy(props) {
  return <AdminAnalyticsChart {...props} />;
}
