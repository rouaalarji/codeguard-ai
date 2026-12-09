import { languageLabel } from "../../lib/languages";

export function LanguagesCard({ languages }: { languages: { language: string; count: number }[] }) {
  const max = Math.max(1, ...languages.map((l) => l.count));
  return (
    <section className="h-full rounded-2xl border border-line bg-ink-900/80 p-5" aria-label="Langages les plus analysés">
      <h2 className="text-sm font-semibold text-white">Langages les plus analysés</h2>
      {languages.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">Aucune donnée pour le moment.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {languages.map((l) => (
            <li key={l.language}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="text-slate-200">{languageLabel(l.language)}</span>
                <span className="tabular-nums text-slate-400">{l.count}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-ink-700" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand-500 to-azure-500 transition-all duration-700"
                  style={{ width: `${(l.count / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
