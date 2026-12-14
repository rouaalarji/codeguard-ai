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

export function Brand({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={`grid place-items-center rounded-lg bg-accent text-accent-contrast ${
          size === "lg" ? "size-10" : "size-8"
        }`}
      >
        <ShieldCheck className={size === "lg" ? "size-5" : "size-[18px]"} aria-hidden="true" />
      </span>
      <span className={`font-semibold tracking-tight text-fg ${size === "lg" ? "text-xl" : "text-[17px]"}`}>
        CodeGuard<span className="ml-1 font-medium text-fg-subtle">AI</span>
      </span>
    </div>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="px-5 pb-4 pt-6">
        <Brand />
      </div>
      <nav aria-label="Navigation principale" className="flex-1 space-y-0.5 px-3 py-2">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                isActive
                  ? "bg-accent-soft font-medium text-accent-text"
                  : "text-fg-muted hover:bg-surface-2 hover:text-fg"
              }`
            }
          >
            <Icon className="size-[18px] shrink-0" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <div
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft-strong text-sm font-semibold text-accent-text"
          >
            {user?.username.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-fg">{user?.username}</p>
            <p className="truncate text-xs text-fg-subtle">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Se déconnecter"
            title="Se déconnecter"
            className="rounded-lg p-2 text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <LogOut className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
