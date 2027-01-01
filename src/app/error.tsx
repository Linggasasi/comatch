"use client";

import { useEffect } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[CoMatch ErrorBoundary]", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAFB] p-4">
      <div className="w-full max-w-md space-y-4 rounded-xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#DC2626]">
          <AlertCircle className="h-4 w-4" />
          Terjadi kendala sementara
        </div>
        <p className="text-xs leading-relaxed text-[#52525B]">
          Aplikasi menangkap error agar tidak berhenti mendadak. Muat ulang tampilan ini untuk
          melanjutkan.
        </p>
        <p className="rounded-md bg-[#F4F5F7] p-2.5 font-mono text-xs text-[#3F3F46]">
          {error.message || "Unexpected runtime error"}
        </p>
        <Button
          onClick={reset}
          className="h-9 w-full gap-2 bg-[#09090B] text-xs font-medium text-white hover:bg-[#1F1F23]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat ulang halaman
        </Button>
      </div>
    </div>
  );
}
