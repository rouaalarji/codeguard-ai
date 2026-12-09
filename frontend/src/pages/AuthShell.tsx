import { Bot, Bug, Lock, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Brand } from "../components/layout/Sidebar";

const FEATURES = [
  { icon: Bug, text: "Analyse statique réelle avec Ruff et Bandit" },
  { icon: Bot, text: "Explications et corrections proposées par l'IA" },
  { icon: Lock, text: "Ton code n'est jamais exécuté sur le serveur" },
];

/** Mise en page commune aux pages Connexion et Inscription. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-ink-900/70 p-12 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-brand-600/20 blur-3xl"
        />
        <Brand />
        <div className="relative">
          <ShieldCheck className="mb-6 size-10 text-brand-400" aria-hidden="true" />
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight text-white">
            La revue de code qui trouve les failles <span className="text-brand-400">avant</span> la production.
          </h2>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-slate-300">
                <span className="grid size-8 place-items-center rounded-lg bg-ink-800 ring-1 ring-line">
                  <Icon className="size-4 text-brand-300" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">Projet MVP · FastAPI · React · PostgreSQL</p>
      </section>

      <main className="flex items-center justify-center px-5 py-12">
        <div className="animate-fade-up w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Brand />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">{title}</h1>
          <p className="mb-7 mt-1.5 text-sm text-slate-400">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
