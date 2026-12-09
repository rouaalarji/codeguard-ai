import { Check, Copy } from "lucide-react";
import { useCopy } from "../../hooks/useCopy";

interface CodeBlockProps {
  code: string;
  label: string;
  tone?: "neutral" | "good";
  copyable?: boolean;
}

/** Bloc de code avec bouton "Copier". On ne modifie jamais le code d'origine de l'utilisateur. */
export function CodeBlock({ code, label, tone = "neutral", copyable = false }: CodeBlockProps) {
  const { copied, copy } = useCopy();
  const border = tone === "good" ? "border-emerald-500/30" : "border-line";
  const head = tone === "good" ? "bg-emerald-500/10 text-emerald-300" : "bg-ink-800 text-slate-400";
  return (
    <div className={`overflow-hidden rounded-lg border ${border} bg-[#0b1020]`}>
      <div className={`flex items-center justify-between px-3 py-1.5 text-xs font-medium ${head}`}>
        <span>{label}</span>
        {copyable && (
          <button
            type="button"
            onClick={() => copy(code)}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-brand-400"
          >
            {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
            {copied ? "Copié !" : "Copier"}
          </button>
        )}
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[13px] leading-relaxed text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}
