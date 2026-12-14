import { languageLabel } from "../../lib/languages";

export function LanguagesCard({ languages }: { languages: { language: string; count: number }[] }) {
  const max = Math.max(1, ...languages.map((l) => l.count));
  return (
    <section className="h-full rounded-xl border border-line bg-surface p-5 shadow-card" aria-label="Langages les plus analysés">
      <h2 className="text-sm font-semibold text-fg">Langages les plus analysés</h2>
      {languages.length === 0 ? (
        <p className="mt-6 text-sm text-fg-subtle">Aucune donnée pour le moment.</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {languages.map((l) => (
            <li key={l.language}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="text-fg">{languageLabel(l.language)}</span>
                <span className="tabular-nums text-fg-muted">{l.count}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
                <div className="h-full rounded-full bg-accent transition-all duration-700" style={{ width: `${(l.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
