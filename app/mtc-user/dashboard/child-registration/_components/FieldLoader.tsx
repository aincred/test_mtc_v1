"use client";

import React from "react";
import { Loader2 } from "lucide-react";

type Props = {
  loading: boolean;
  text: string;
  failed?: boolean;
  onRetry?: () => void;
  hint?: string;
  children: React.ReactNode;
};

/** Covers a dropdown with a shimmer and spinner while its options load. */
export default function FieldLoader({ loading, text, failed, onRetry, hint, children }: Props) {
  return (
    <div>
      <div className="relative" aria-busy={loading}>
        {children}
        {loading && (
          <div role="status" className="absolute inset-0 flex items-center gap-2 overflow-hidden rounded-xl border border-indigo-200 bg-indigo-50 px-4 text-sm font-medium text-indigo-700">
            <span aria-hidden className="absolute inset-0 animate-pulse bg-indigo-100 motion-reduce:animate-none" />
            <Loader2 className="relative h-4 w-4 animate-spin" />
            <span className="relative">{text}</span>
          </div>
        )}
      </div>
      {failed ? (
        <p role="alert" className="mt-1 text-xs text-red-600">
          Could not load the list.{" "}
          <button type="button" onClick={onRetry} className="font-semibold underline">Try again</button>
        </p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}
