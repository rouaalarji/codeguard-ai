import {
  GitBranch,
  GitPullRequest,
  History,
  LayoutDashboard,
  LogOut,
  ScanSearch,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

const NAV = [
  { to: "/", label: "Tableau de bord", icon: LayoutDashboard, end: true },
  { to: "/analysis/new", label: "Nouvelle analyse", icon: ScanSearch, end: false },
  { to: "/github", label: "Dépôts GitHub", icon: GitBranch, end: false },
  { to: "/pull-requests", label: "Pull Requests", icon: GitPullRequest, end: false },
  { to: "/history", label: "Historique", icon: History, end: false },
  { to: "/settings", label: "Paramètres", icon: Settings, end: false },
];

export function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="rounded-xl bg-gradient-to-br from-brand-500 to-azure-500 p-2 shadow-lg shadow-brand-600/30">
        <ShieldCheck className="size-5 text-white" aria-hidden="true" />
      </div>
      <span className="text-base font-semibold tracking-tight text-white">
        CodeGuard <span className="text-brand-400">AI</span>
      </span>
    </div>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  return (
    <div className="flex h-full flex-col bg-ink-900/90 backdrop-blur">
      <div className="px-5 py-6">
        <Brand />
      </div>
      <nav aria-label="Navigation principale" className="flex-1 space-y-1 px-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-brand-500/15 text-white ring-1 ring-inset ring-brand-500/30"
                  : "text-slate-400 hover:bg-ink-800 hover:text-white"
              }`
            }
          >
            <Icon className="size-[18px] shrink-0" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <div
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-azure-500 text-sm font-semibold text-white"
          >
            {user?.username.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user?.username}</p>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Se déconnecter"
            title="Se déconnecter"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-ink-800 hover:text-white focus-visible:outline-2 focus-visible:outline-brand-400"
          >
            <LogOut className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
