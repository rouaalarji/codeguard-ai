import { SEVERITIES, SEVERITY_STYLES } from "../../lib/severity";
import type { Severity } from "../../types";

export function SeverityCounts({ counts }: { counts: Record<Severity, number> }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Répartition par gravité">
      {SEVERITIES.map((sev) => (
        <li
          key={sev}
          className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${SEVERITY_STYLES[sev].badge}`}
        >
          <span className={`size-1.5 rounded-full ${SEVERITY_STYLES[sev].dot}`} aria-hidden="true" />
          {SEVERITY_STYLES[sev].label}
          <span className="tabular-nums">{counts[sev] ?? 0}</span>
        </li>
      ))}
    </ul>
  );
}
