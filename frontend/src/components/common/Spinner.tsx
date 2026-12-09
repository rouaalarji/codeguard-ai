import { Loader2 } from "lucide-react";

export function Spinner({ className = "size-4" }: { className?: string }) {
  return <Loader2 className={`${className} animate-spin`} aria-hidden="true" />;
}

export function FullPageSpinner({ label = "Chargement…" }: { label?: string }) {
  return (
    <div className="flex h-full min-h-64 items-center justify-center gap-3 text-slate-400" role="status">
      <Spinner className="size-5" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
