import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
} from "recharts";
import { SEVERITIES, SEVERITY_STYLES } from "../../lib/severity";
import type { DashboardStats, Severity } from "../../types";

const TOOLTIP_STYLE = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: 10,
  color: "var(--fg)",
  fontSize: 12,
  boxShadow: "var(--sh-pop)",
};

function shortDate(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}

function ActivityChart({ activity }: { activity: DashboardStats["activity"] }) {
  const total = activity.reduce((sum, p) => sum + p.count, 0);
  const data = activity.map((p) => ({ ...p, label: shortDate(p.date) }));
  return (
    <section className="rounded-xl border border-line bg-surface p-5 shadow-card lg:col-span-2" aria-label="Activité des analyses">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-fg">Activité</h2>
        <span className="text-xs text-fg-subtle">
          {total} analyse{total > 1 ? "s" : ""} sur {activity.length} jours
        </span>
      </div>
      <div className="h-64" role="img" aria-label={`Analyses par jour sur ${activity.length} jours : ${total} au total`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "var(--fg-subtle)", fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
            <YAxis allowDecimals={false} tick={{ fill: "var(--fg-subtle)", fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={{ color: "var(--accent-text)" }}
              formatter={(value) => [value, "Analyses"]}
              cursor={{ stroke: "var(--accent)", strokeOpacity: 0.25 }}
            />
            <Area type="monotone" dataKey="count" stroke="var(--accent)" strokeWidth={2} fill="url(#activityFill)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function SeverityChart({ distribution }: { distribution: DashboardStats["severity_distribution"] }) {
  const data = SEVERITIES.map((s) => ({ severity: s, value: distribution[s] ?? 0 })).filter((d) => d.value > 0);
  const total = SEVERITIES.reduce((sum, s) => sum + (distribution[s] ?? 0), 0);
  return (
    <section className="rounded-xl border border-line bg-surface p-5 shadow-card" aria-label="Répartition par gravité">
      <h2 className="mb-4 text-sm font-semibold text-fg">Répartition par gravité</h2>
      {total === 0 ? (
        <p className="py-16 text-center text-sm text-fg-subtle">Aucun problème détecté pour le moment.</p>
      ) : (
        <>
          <div className="relative h-44" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="severity" innerRadius={52} outerRadius={78} paddingAngle={3} stroke="none">
                  {data.map((d) => (
                    <Cell key={d.severity} fill={SEVERITY_STYLES[d.severity].cssVar} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value, name) => [value, SEVERITY_STYLES[name as Severity]?.label ?? name]} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="text-center">
                <p className="text-2xl font-semibold tabular-nums text-fg">{total}</p>
                <p className="text-[11px] text-fg-subtle">problèmes</p>
              </div>
            </div>
          </div>
          <ul className="mt-3 space-y-2">
            {SEVERITIES.map((s) => (
              <li key={s} className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-fg-muted">
                  <span className={`size-2 rounded-full ${SEVERITY_STYLES[s].dot}`} aria-hidden="true" />
                  {SEVERITY_STYLES[s].label}
                </span>
                <span className="tabular-nums text-fg-muted">{distribution[s] ?? 0}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Graphiques du tableau de bord (charge a la demande: Recharts est une grosse dependance). */
export default function DashboardCharts({ stats }: { stats: DashboardStats }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <ActivityChart activity={stats.activity} />
      <SeverityChart distribution={stats.severity_distribution} />
    </div>
  );
}
