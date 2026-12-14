import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Brand, Sidebar } from "./Sidebar";

export function AppLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  // Ferme le menu mobile a chaque changement de page
  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <div className="flex min-h-full">
      {/* Barre laterale (ordinateur) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-surface lg:block">
        <Sidebar />
      </aside>

      {/* Barre du haut + tiroir (mobile) */}
      <div className="fixed inset-x-0 top-0 z-30 flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ouvrir le menu"
          className="rounded-lg p-2 text-fg-muted hover:bg-surface-2"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Fermer le menu"
            className="animate-fade-in absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <div className="animate-fade-in absolute inset-y-0 left-0 w-72 border-r border-line bg-surface shadow-pop">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fermer le menu"
              className="absolute right-3 top-4 z-10 rounded-lg p-2 text-fg-muted hover:bg-surface-2"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 px-4 pb-12 pt-20 sm:px-6 lg:ml-64 lg:px-10 lg:pt-10">
        <div className="mx-auto max-w-7xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
