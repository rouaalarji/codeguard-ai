import { useEffect, useState } from "react";
import { scoreColor } from "../../lib/severity";

interface ScoreGaugeProps {
  label: string;
  score: number | null;
  hint?: string;
}

/** Jauge circulaire 0-100 avec animation a l'affichage. */
export function ScoreGauge({ label, score, hint }: ScoreGaugeProps) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(score ?? 0));
    return () => cancelAnimationFrame(id);
  }, [score]);

  const color = scoreColor(score);
  const offset = circumference * (1 - Math.min(Math.max(shown, 0), 100) / 100);

  return (
    <div className="flex items-center gap-5 rounded-xl border border-line bg-surface p-5 shadow-card">
      <div className="relative size-24 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--surface-3)" strokeWidth="8" />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={color.stroke}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 900ms ease-out" }}
          />
        </svg>
        <span
          className={`absolute inset-0 grid place-items-center text-[26px] font-semibold tabular-nums ${color.text}`}
          aria-label={`${label}: ${score === null ? "non disponible" : `${score} sur 100`}`}
        >
          {score === null ? "—" : Math.round(score)}
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-fg">{label}</p>
        <p className="mt-1 text-xs leading-relaxed text-fg-subtle">{hint ?? "sur 100"}</p>
      </div>
    </div>
  );
}
